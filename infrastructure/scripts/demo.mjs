#!/usr/bin/env node
/**
 * Runs the CafeOS websites by hand on your own computer (Windows 11, macOS or Linux), without Ubuntu/WSL/Docker.
 *
 * It does NOT install PostgreSQL or Redis: install them once (see docs/WINDOWS_DEMO.md) and keep them running.
 * Then this script builds the project, creates the demo database, starts the API and the three websites, and creates
 * a demo Super Admin and one demo restaurant owner with one-time invitation links. There are NO default passwords:
 * each person sets their own password and enrols their own authenticator app (MFA is mandatory for both).
 *
 * Usage: node infrastructure/scripts/demo.mjs [setup|start|update|links|check|reset|stop] [--skip-build]
 *   setup   (default) build, create the database, start everything, create the demo accounts, print the links
 *   start   start everything again after a restart of the computer (no rebuild)
 *   update  after `git pull`: reinstall, rebuild, restart
 *   links   print the addresses and the saved first-sign-in links again
 *   check   health of every part, plus a sign-in request like a browser sends it
 *   reset   wipe the demo database and make fresh demo accounts (use it if the authenticator app was lost)
 *   stop    stop the API and the three websites (PostgreSQL and Redis keep running)
 *   --skip-build  with setup: do not reinstall/rebuild (use it when the build is already done)
 *
 * Optional environment: CAFEOS_PG_PORT (5432), CAFEOS_REDIS_PORT (6379), CAFEOS_DB_NAME (cafeos_demo),
 * CAFEOS_PG_PASSWORD (otherwise you are asked), CAFEOS_SUPERUSER_URL (full superuser URL, overrides the two before),
 * CAFEOS_DEV_DIR (where state and logs live; default ~/.cafeos-demo), DEMO_ADMIN_EMAIL, DEMO_OWNER_EMAIL,
 * DEMO_TENANT_NAME, DEMO_TENANT_SLUG. The demo emails are only identifiers inside this throw-away database;
 * nothing is ever sent to them.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import { homedir, uptime } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const IS_WIN = process.platform === 'win32';
const BASE = resolve(process.env.CAFEOS_DEV_DIR || join(homedir(), '.cafeos-demo'));
const ENV_FILE = join(BASE, 'api.env');
const LINKS = join(BASE, 'demo-links.txt');
const DONE = join(BASE, 'demo-accounts.done');
const PIDS = join(BASE, 'pids.json');

const PG_PORT = Number(process.env.CAFEOS_PG_PORT || 5432);
const REDIS_PORT = Number(process.env.CAFEOS_REDIS_PORT || 6379);
const DB_NAME = process.env.CAFEOS_DB_NAME || 'cafeos_demo';
const SA_EMAIL = process.env.DEMO_ADMIN_EMAIL || 'admin@demo.cafeos.dev';
const OWNER_EMAIL = process.env.DEMO_OWNER_EMAIL || 'owner@demo.cafeos.dev';
const TENANT_NAME = process.env.DEMO_TENANT_NAME || 'Demo Cafe';
const TENANT_SLUG = process.env.DEMO_TENANT_SLUG || 'demo-cafe';

const API_PORT = 4000;
const APPS = [
  { name: 'customer-web', port: 3000, label: 'Customer website' },
  { name: 'admin-web', port: 3001, label: 'Restaurant admin' },
  { name: 'super-admin', port: 3002, label: 'Super Admin' },
];
const HEALTH = [
  { label: 'API', port: API_PORT, path: '/health/live' },
  ...APPS.map((a) => ({ label: a.label, port: a.port, path: '/login' })),
];

class UserError extends Error {}
const fail = (message) => {
  throw new UserError(message);
};
const step = (message) => console.log(`==> ${message}`);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const url = (port) => `http://localhost:${port}`;

// ---------------------------------------------------------------------------------------------------------------
// Running other programs
// ---------------------------------------------------------------------------------------------------------------

/** On Windows pnpm and npm are .cmd files, which need a shell. Our own `node` never goes through a shell. */
function run(cmd, args, { cwd = ROOT, env = {}, capture = false } = {}) {
  const result = spawnSync(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    shell: IS_WIN && cmd !== process.execPath,
    encoding: 'utf8',
    windowsHide: true,
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function runOrFail(what, cmd, args, options) {
  const result = run(cmd, args, options);
  if (result.status !== 0) {
    const detail = options?.capture ? `\n${result.stderr.trim()}` : '';
    fail(`${what} nahi chala (exit code ${result.status}).${detail}`);
  }
  return result;
}

/** The environment of the API and its CLIs: the process environment minus anything the env file sets itself,
 *  because `node --env-file` never overrides a variable that already exists (for example a DATABASE_URL set globally). */
function apiEnv() {
  const env = { ...process.env };
  if (existsSync(ENV_FILE)) {
    for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
      const key = /^([A-Z0-9_]+)=/.exec(line)?.[1];
      if (key) delete env[key];
    }
  }
  return env;
}

function apiCli(name, ...args) {
  const result = spawnSync(
    process.execPath,
    [`--env-file=${ENV_FILE}`, join('dist', 'cli', `${name}.js`), ...args],
    { cwd: join(ROOT, 'services', 'api'), env: apiEnv(), encoding: 'utf8', windowsHide: true },
  );
  if (result.status !== 0) {
    fail(`${name} nahi chala (exit code ${result.status}).\n${(result.stderr ?? '').trim()}`);
  }
  return result.stdout ?? '';
}

// ---------------------------------------------------------------------------------------------------------------
// Looking at the network
// ---------------------------------------------------------------------------------------------------------------

function tcpOpen(port, timeoutMs = 1500) {
  return new Promise((done) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    const finish = (ok) => {
      socket.destroy();
      done(ok);
    };
    socket.setTimeout(timeoutMs, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

function redisPing(port, timeoutMs = 2000) {
  return new Promise((done) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    const finish = (text) => {
      socket.destroy();
      done(text);
    };
    socket.setTimeout(timeoutMs, () => finish(''));
    socket.once('error', () => finish(''));
    socket.once('connect', () => socket.write('PING\r\n'));
    socket.once('data', (data) => finish(data.toString('utf8')));
  });
}

async function httpStatus(address) {
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(3000) });
    return response.status;
  } catch {
    return 0;
  }
}

async function healthy() {
  for (const h of HEALTH) {
    if ((await httpStatus(`http://127.0.0.1:${h.port}${h.path}`)) !== 200) return false;
  }
  return true;
}

async function waitFor(what, test, seconds, logFile) {
  for (let i = 0; i < seconds * 2; i++) {
    if (await test()) return;
    await sleep(500);
  }
  const log = logFile ? `\nLog: ${logFile}\n${tail(logFile)}` : '';
  fail(`${what} ${seconds} second mein shuru nahi hua.${log}`);
}

function tail(file, lines = 15) {
  try {
    return readFileSync(file, 'utf8').trim().split('\n').slice(-lines).join('\n');
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------------------------------------------
// What must be installed
// ---------------------------------------------------------------------------------------------------------------

function assertNode() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major !== 22 || minor < 12) {
    fail(
      `Node ${process.versions.node} mila. Is project ko Node 22 (22.12 ya naya) chahiye.\n` +
        'Windows par: winget install OpenJS.NodeJS.22   (phir PowerShell band karke naya kholein)',
    );
  }
}

function ensurePnpm() {
  if (run('pnpm', ['--version'], { capture: true }).status === 0) return;
  const wanted = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
    .packageManager.split('@')[1]
    .split('+')[0];
  step(`Installing pnpm ${wanted}`);
  runOrFail('pnpm ki installation', 'npm', ['install', '-g', `pnpm@${wanted}`]);
  if (run('pnpm', ['--version'], { capture: true }).status !== 0) {
    fail(
      'pnpm install ho gaya, lekin yeh window use nahi dhoondh pa rahi.\n' +
        'PowerShell band karke naya kholein aur wahi command dobara chalayein.',
    );
  }
}

async function assertServices() {
  if (!(await tcpOpen(PG_PORT))) {
    fail(
      `PostgreSQL port ${PG_PORT} par nahi chal raha.\n` +
        'Install karein aur chalta rakhein (docs/WINDOWS_DEMO.md, "Pehli baar": PostgreSQL 16).\n' +
        'Agar aap ne doosra port rakha hai: CAFEOS_PG_PORT set karein.',
    );
  }
  const pong = await redisPing(REDIS_PORT);
  if (pong.startsWith('-NOAUTH') || pong.startsWith('-ERR')) {
    fail(
      `Redis port ${REDIS_PORT} par password maang raha hai. Demo ke liye bina password wala Redis chahiye.`,
    );
  }
  if (!pong.startsWith('+PONG')) {
    fail(
      `Redis port ${REDIS_PORT} par nahi chal raha.\n` +
        'Windows par: winget install Memurai.MemuraiDeveloper  (yeh service ki tarah khud chalta hai).\n' +
        'Agar doosra port hai: CAFEOS_REDIS_PORT set karein.',
    );
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------------------------------------------

function askHidden(question) {
  return new Promise((done) => {
    if (!process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin });
      rl.question(question, (answer) => {
        rl.close();
        done(answer);
      });
      return;
    }
    process.stdout.write(question);
    let typed = '';
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off('data', onData);
          process.stdout.write('\n');
          done(typed);
          return;
        }
        if (ch === '\u0003') process.exit(130);
        if (ch === '\u007f' || ch === '\b') typed = typed.slice(0, -1);
        else typed += ch;
      }
    };
    process.stdin.on('data', onData);
  });
}

async function superuserUrl() {
  if (process.env.CAFEOS_SUPERUSER_URL) return process.env.CAFEOS_SUPERUSER_URL;
  let password = process.env.CAFEOS_PG_PASSWORD;
  if (password === undefined) {
    password = await askHidden(
      "PostgreSQL ke 'postgres' user ka password (jo PostgreSQL install karte waqt rakha tha): ",
    );
  }
  return `postgresql://postgres:${encodeURIComponent(password)}@127.0.0.1:${PG_PORT}/postgres`;
}

/** Creates the roles, the database and all tables, and the env file with fresh random role passwords. */
async function ensureDatabase({ drop = false } = {}) {
  if (existsSync(ENV_FILE) && !drop) return;
  step(drop ? 'Wiping and re-creating the demo database' : 'Creating the demo database');
  if (!/^[a-z_][a-z0-9_]*$/.test(DB_NAME))
    fail(`CAFEOS_DB_NAME "${DB_NAME}" theek nahi (a-z, 0-9, _).`);
  const superuser = await superuserUrl();
  const secret = () => randomBytes(18).toString('base64url');
  const pw = { owner: secret(), app: secret(), auth: secret(), platform: secret() };
  const result = run('pnpm', ['--silent', 'exec', 'tsx', 'scripts/db-setup.ts'], {
    cwd: join(ROOT, 'database'),
    env: {
      CAFEOS_SUPERUSER_URL: superuser,
      CAFEOS_DB_NAME: DB_NAME,
      CAFEOS_OWNER_PASSWORD: pw.owner,
      CAFEOS_APP_PASSWORD: pw.app,
      CAFEOS_AUTH_PASSWORD: pw.auth,
      CAFEOS_PLATFORM_PASSWORD: pw.platform,
      ...(drop ? { CAFEOS_DB_DROP: '1' } : {}),
    },
  });
  if (result.status !== 0) {
    fail(
      'Database nahi bana. Sab se aam wajah: postgres user ka password galat, ya PostgreSQL band hai.\n' +
        'Upar ka error dekhein, theek karke wahi command dobara chalayein.',
    );
  }
  const dbUrl = (user, password) =>
    `postgresql://${user}:${password}@127.0.0.1:${PG_PORT}/${DB_NAME}`;
  const lines = [
    'NODE_ENV=development',
    `PORT=${API_PORT}`,
    'LOG_LEVEL=warn',
    `PUBLIC_API_URL=http://localhost:${API_PORT}`,
    'APP_WEB_URL=http://localhost:3001',
    'CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:3002',
    `DATABASE_MIGRATION_URL=${dbUrl('cafeos_owner', pw.owner)}`,
    `DATABASE_URL=${dbUrl('cafeos_app', pw.app)}`,
    `DATABASE_AUTH_URL=${dbUrl('cafeos_auth', pw.auth)}`,
    `DATABASE_PLATFORM_URL=${dbUrl('cafeos_platform', pw.platform)}`,
    `REDIS_URL=redis://127.0.0.1:${REDIS_PORT}`,
    'RATE_LIMIT_ENABLED=false',
    'SWAGGER_ENABLED=false',
    '',
  ];
  mkdirSync(BASE, { recursive: true });
  writeFileSync(ENV_FILE, lines.join('\n'), { mode: 0o600 });
}

// ---------------------------------------------------------------------------------------------------------------
// Build and processes
// ---------------------------------------------------------------------------------------------------------------

function installAndBuild() {
  step('Installing packages and building (first time takes several minutes)');
  runOrFail('pnpm install', 'pnpm', ['install', '--frozen-lockfile']);
  runOrFail('prisma generate', 'pnpm', ['--filter', '@cafeos/database', 'generate']);
  runOrFail('pnpm build', 'pnpm', ['build']);
}

/** The saved process ids, unless they were saved before the computer last restarted (then they mean nothing). */
function readPids() {
  try {
    if (Date.now() - statSync(PIDS).mtimeMs > uptime() * 1000) return {};
    return JSON.parse(readFileSync(PIDS, 'utf8'));
  } catch {
    return {};
  }
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

function commandLine(pid) {
  try {
    if (process.platform === 'linux')
      return readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ');
    const result = IS_WIN
      ? spawnSync(
          'powershell.exe',
          [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            `(Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}").CommandLine`,
          ],
          { encoding: 'utf8', windowsHide: true },
        )
      : spawnSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' });
    return result.stdout ?? '';
  } catch {
    return '';
  }
}

/** A saved process id is only trusted if that process still looks like one of ours (ids can be reused). Next.js
 *  renames its process to "next-server (vX)" on Linux and macOS, which hides the folder from the command line. */
const looksOurs = (command) =>
  command.toLowerCase().includes(ROOT.toLowerCase()) || /^next-server/.test(command.trim());
const isOurs = (pid) => alive(pid) && looksOurs(commandLine(pid));

function killTree(pid) {
  if (IS_WIN) {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    return;
  }
  for (const target of [-pid, pid]) {
    try {
      process.kill(target, 'SIGTERM');
    } catch {
      // already gone
    }
  }
}

async function stopApps() {
  const pids = readPids();
  for (const pid of Object.values(pids)) {
    if (typeof pid === 'number' && isOurs(pid)) killTree(pid);
  }
  rmSync(PIDS, { force: true });
  for (let i = 0; i < 20; i++) {
    const open = await Promise.all(
      [API_PORT, ...APPS.map((a) => a.port)].map((p) => tcpOpen(p, 300)),
    );
    if (!open.some(Boolean)) return;
    await sleep(500);
  }
}

function launch(name, cwd, args, env) {
  mkdirSync(BASE, { recursive: true });
  const out = openSync(join(BASE, `${name}.log`), 'w');
  const err = openSync(join(BASE, `${name}.err.log`), 'w');
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    detached: true,
    stdio: ['ignore', out, err],
    windowsHide: true,
  });
  child.on('error', (error) => console.error(`${name} start nahi hua: ${error.message}`));
  child.unref();
  closeSync(out);
  closeSync(err);
  return child.pid;
}

async function startStack() {
  if (await healthy()) {
    step('Everything is already running');
    return;
  }
  step('Starting the API and the three websites');
  await stopApps();
  for (const port of [API_PORT, ...APPS.map((a) => a.port)]) {
    if (await tcpOpen(port)) {
      fail(
        `Port ${port} par pehle se koi aur program chal raha hai (shayad purana node).\n` +
          'Pehle chalayein: node infrastructure/scripts/demo.mjs stop\n' +
          'Phir bhi na khule to Task Manager mein "Node.js JavaScript Runtime" band karein, ya computer restart karein.',
      );
    }
  }
  await ensureDatabase();
  runOrFail(
    'Permission seed',
    process.execPath,
    [`--env-file=${ENV_FILE}`, join('dist', 'cli', 'seed-permissions.js')],
    {
      cwd: join(ROOT, 'services', 'api'),
      env: apiEnv(),
    },
  );

  const pids = {};
  const apiDir = join(ROOT, 'services', 'api');
  pids.api = launch(
    'api',
    apiDir,
    [`--env-file=${ENV_FILE}`, join(apiDir, 'dist', 'main.js')],
    apiEnv(),
  );
  writeFileSync(PIDS, JSON.stringify(pids));
  await waitFor(
    'API',
    async () => (await httpStatus(`http://127.0.0.1:${API_PORT}/health/live`)) === 200,
    60,
    join(BASE, 'api.err.log'),
  );

  for (const app of APPS) {
    const dir = join(ROOT, 'apps', app.name);
    const next = createRequire(join(dir, 'package.json')).resolve('next/dist/bin/next');
    if (!existsSync(join(dir, '.next', 'BUILD_ID'))) {
      step(`Building ${app.name}`);
      runOrFail(`next build (${app.name})`, process.execPath, [next, 'build'], { cwd: dir });
    }
    pids[app.name] = launch(app.name, dir, [next, 'start', '-p', String(app.port)], {
      ...process.env,
      NODE_ENV: 'production',
    });
    writeFileSync(PIDS, JSON.stringify(pids));
  }
  for (const app of APPS) {
    await waitFor(
      app.label,
      async () => (await httpStatus(`http://127.0.0.1:${app.port}/login`)) === 200,
      90,
      join(BASE, `${app.name}.err.log`),
    );
    console.log(`  ${app.label} ready on :${app.port}`);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Accounts, checks, links
// ---------------------------------------------------------------------------------------------------------------

const tokenOf = (output) => /token=([A-Za-z0-9_-]+)/.exec(output)?.[1] ?? '';

function createAccounts() {
  if (existsSync(DONE)) {
    console.log(
      "==> Demo accounts already exist (their passwords and authenticator are yours; 'reset' makes new ones)",
    );
    return;
  }
  step('Creating the demo Super Admin and restaurant');
  const saToken = tokenOf(
    apiCli('create-super-admin', '--email', SA_EMAIL, '--name', 'Demo Platform Admin'),
  );
  const ownerToken = tokenOf(
    apiCli(
      'create-tenant',
      '--as',
      SA_EMAIL,
      '--name',
      TENANT_NAME,
      '--slug',
      TENANT_SLUG,
      '--owner-email',
      OWNER_EMAIL,
      '--owner-name',
      'Demo Owner',
    ),
  );
  if (!saToken || !ownerToken) {
    fail(
      'Invitation link nahi bana. Saaf shuruaat ke liye chalayein: node infrastructure/scripts/demo.mjs reset',
    );
  }
  writeFileSync(
    LINKS,
    [
      `Super Admin (email: ${SA_EMAIL})`,
      `  ${url(3002)}/accept-invite?token=${saToken}`,
      '',
      `Restaurant owner "${TENANT_NAME}" (email: ${OWNER_EMAIL})`,
      `  ${url(3001)}/accept-invite?token=${ownerToken}`,
      '',
    ].join('\n'),
    { mode: 0o600 },
  );
  writeFileSync(DONE, '');
}

/** The sign-in request a browser sends from the app's own page must reach the app (not be refused as cross-site). */
async function check() {
  let ok = true;
  step('Health');
  for (const h of HEALTH) {
    const up = (await httpStatus(`http://127.0.0.1:${h.port}${h.path}`)) === 200;
    console.log(`  ${up ? 'OK  ' : 'FAIL'}  :${h.port}  ${h.label}`);
    if (!up) ok = false;
  }
  if (!ok) return false;
  step('Sign-in request (wrong password, as a browser sends it)');
  try {
    const base = 'http://127.0.0.1:3001';
    const response = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: base,
        'sec-fetch-site': 'same-origin',
      },
      body: JSON.stringify({ email: 'nobody@demo.cafeos.dev', password: 'not-a-real-password-1' }),
      signal: AbortSignal.timeout(10000),
    });
    const body = await response.text();
    if (body.includes('"code":"forbidden"')) {
      console.log('  FAIL  app ne request "cross-site" kehkar roki.');
      ok = false;
    } else if (body.includes('"code":"invalid_credentials"')) {
      console.log(
        '  OK    request app tak pahunchti hai (galat password par 401, jaisa hona chahiye)',
      );
    } else {
      console.log(
        `  ?     natija saaf nahi (status ${response.status}); browser se sign-in khud try karein`,
      );
    }
  } catch (error) {
    console.log(`  ?     sign-in check nahi ho saka: ${error.message}`);
  }
  return ok;
}

function showLinks() {
  console.log(`
==================== CafeOS - hath se test ====================
Websites (Chrome ya Edge mein kholein):
${APPS.map((a) => `  ${a.label.padEnd(18)} ${url(a.port)}${a.name === 'customer-web' ? '' : '/login'}`).join('\n')}

Pehli baar sign-in ke links (har link sirf EK baar chalta hai, 7 din tak):`);
  if (existsSync(LINKS))
    console.log(readFileSync(LINKS, 'utf8').trimEnd().replace(/^/gm, '  ') + '\n');
  else console.log('  (abhi koi account nahi bana: node infrastructure/scripts/demo.mjs setup)');
  console.log(`Kaise: link kholein -> apna password banayein -> phone ki authenticator app
(Google Authenticator / Microsoft Authenticator) se QR scan karke 6-digit code dalein.
Yeh MFA Super Admin aur Owner dono ke liye zaroori hai.
Customer website par koi link nahi: wahan "Create an account" se khud account banayein.

Computer restart ke baad:   node infrastructure/scripts/demo.mjs start
Links dobara dekhne ke liye: node infrastructure/scripts/demo.mjs links
===============================================================`);
}

// ---------------------------------------------------------------------------------------------------------------

async function main() {
  const command = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'setup';
  const skipBuild = process.argv.includes('--skip-build');
  switch (command) {
    case 'setup':
      assertNode();
      ensurePnpm();
      await assertServices();
      if (!skipBuild) installAndBuild();
      await ensureDatabase();
      await startStack();
      createAccounts();
      await check();
      showLinks();
      break;
    case 'start':
      assertNode();
      await assertServices();
      if (!existsSync(ENV_FILE))
        fail('Abhi setup nahi hua. Pehle chalayein: node infrastructure/scripts/demo.mjs setup');
      await startStack();
      await check();
      showLinks();
      break;
    case 'update':
      assertNode();
      ensurePnpm();
      await assertServices();
      installAndBuild();
      await stopApps();
      await startStack();
      await check();
      showLinks();
      break;
    case 'links':
      showLinks();
      break;
    case 'check':
      process.exitCode = (await check()) ? 0 : 1;
      break;
    case 'stop':
      await stopApps();
      console.log('Stopped (PostgreSQL and Redis keep running).');
      break;
    case 'reset': {
      assertNode();
      ensurePnpm();
      await assertServices();
      const folder = basename(BASE);
      if (folder !== '.cafeos-demo' && !folder.startsWith('cafeos-demo-')) {
        fail(
          `Refusing to wipe ${BASE} (only a folder named .cafeos-demo or cafeos-demo-* is wiped).`,
        );
      }
      step('Wiping the demo state');
      await stopApps();
      for (const file of [LINKS, DONE, PIDS]) rmSync(file, { force: true });
      for (const app of ['api', ...APPS.map((a) => a.name)]) {
        for (const suffix of ['.log', '.err.log'])
          rmSync(join(BASE, `${app}${suffix}`), { force: true });
      }
      await ensureDatabase({ drop: true });
      await startStack();
      createAccounts();
      await check();
      showLinks();
      break;
    }
    default:
      console.log(
        'usage: node infrastructure/scripts/demo.mjs [setup|start|update|links|check|reset|stop] [--skip-build]',
      );
      process.exitCode = 2;
  }
}

main().catch((error) => {
  if (error instanceof UserError) console.error(`\nERROR: ${error.message}`);
  else console.error(error);
  process.exit(1);
});
