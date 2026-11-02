#!/usr/bin/env node
/**
 * CafeOS policy check: NO payment gateway, NO payment API, NO payment webhooks (ADR-012).
 *
 * Fails (exit code 1) when it finds, outside docs/:
 *  - a dependency on a payment SDK (package.json, pubspec.yaml) or an import/require of one,
 *  - environment variable names that look like payment gateway credentials,
 *  - webhook routes or webhook/gateway tables or models.
 *
 * Usage: node infrastructure/scripts/policy-check.mjs [--root <dir>] [--json]
 * Manual payment method names such as JAZZCASH_MANUAL are allowed.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';

const PAYMENT_PACKAGE =
  /^(stripe|@stripe\/.+|paypal[-\w.]*|@paypal\/.+|braintree[-\w.]*|razorpay[-\w.]*|@adyen\/.+|adyen[-\w.]*|square|squareup|@square\/.+|2checkout[-\w.]*|authorizenet|payfast[-\w.]*|safepay[-\w.]*|jazzcash[-\w.]*|easypaisa[-\w.]*|mollie[-\w.]*|@mollie\/.+|paystack[-\w.]*|flutterwave[-\w.]*|klarna[-\w.]*|@klarna\/.+|payu[-\w.]*|worldpay[-\w.]*|cybersource[-\w.]*|sslcommerz[-\w.]*|iyzipay|midtrans[-\w.]*|xendit[-\w.]*|checkout-sdk[-\w.]*|@checkout\.com\/.+|flutter_stripe|flutter_paypal[-\w.]*|razorpay_flutter|pay|pay_android|pay_ios)$/i;

const ENV_NAME =
  /\b(STRIPE|PAYPAL|BRAINTREE|RAZORPAY|ADYEN|PAYFAST|SAFEPAY|MERCHANT_ID|MERCHANT_KEY|PAYMENT_GATEWAY|PAYMENT_API|WEBHOOK_SECRET|WEBHOOK_URL|GATEWAY_KEY|GATEWAY_SECRET)[A-Z0-9_]*\b|\b(JAZZCASH|EASYPAISA)_(API|KEY|SECRET|MERCHANT|URL|TOKEN|WEBHOOK|PASSWORD|STORE|INTEGRITY)[A-Z0-9_]*\b/;

const WEBHOOK_ROUTE = /@(Get|Post|Put|Patch|Delete|All)\(\s*['"`][^'"`]*webhook/i;
const SQL_TABLE =
  /create\s+table\s+(if\s+not\s+exists\s+)?["`]?[\w.]*(webhook|gateway|payment_intent)/i;
const PRISMA_MODEL = /^\s*model\s+\w*(Webhook|Gateway|PaymentIntent)\w*/m;
const IMPORT_SPEC = /(?:from\s+|require\(\s*|import\(\s*)['"]([^'"]+)['"]/g;

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  '.next',
  'coverage',
  '.git',
  '.turbo',
  'generated',
  'docs',
  '.dart_tool',
  'build',
]);
const SOURCE_EXT = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.dart',
  '.sql',
  '.prisma',
  '.yml',
  '.yaml',
  '.json',
]);

// The ONLY file allowed to contain gateway-looking strings: it holds deliberate negative fixtures that prove
// this very check works. Nothing else is exempt (docs/ is skipped because it explains the ban in words).
const FIXTURE_FILES = new Set(['services/api/test/security.spec.ts']);

function rootPackageName(spec) {
  if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('node:')) return null;
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) yield* walk(full);
    } else {
      yield full;
    }
  }
}

export function scan(root) {
  const violations = [];
  const add = (file, rule, detail) => violations.push({ file: relative(root, file), rule, detail });

  for (const file of walk(root)) {
    const name = basename(file);
    const ext = extname(file);
    if (
      name === 'policy-check.mjs' ||
      FIXTURE_FILES.has(relative(root, file).split('\\').join('/'))
    )
      continue;
    const isEnvFile = name.startsWith('.env');
    if (!isEnvFile && !SOURCE_EXT.has(ext)) continue;
    if (/webhook/i.test(name)) add(file, 'webhook-file', `file name contains "webhook"`);

    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }

    if (name === 'package.json') {
      try {
        const pkg = JSON.parse(text);
        for (const group of [
          'dependencies',
          'devDependencies',
          'peerDependencies',
          'optionalDependencies',
        ]) {
          for (const dep of Object.keys(pkg[group] ?? {})) {
            if (PAYMENT_PACKAGE.test(dep)) add(file, 'payment-package', `${group}: ${dep}`);
          }
        }
      } catch {
        add(file, 'invalid-json', 'package.json could not be parsed');
      }
      continue;
    }

    if (name === 'pubspec.yaml') {
      for (const m of text.matchAll(/^\s{2}([a-z0-9_]+):/gm)) {
        if (PAYMENT_PACKAGE.test(m[1])) add(file, 'payment-package', `pubspec dependency: ${m[1]}`);
      }
    }

    const lines = text.split('\n');
    lines.forEach((line, i) => {
      const env = line.match(ENV_NAME);
      if (env) add(file, 'payment-env-name', `line ${i + 1}: ${env[0]}`);
    });

    for (const m of text.matchAll(IMPORT_SPEC)) {
      const pkg = rootPackageName(m[1]);
      if (pkg && PAYMENT_PACKAGE.test(pkg)) add(file, 'payment-import', `imports ${pkg}`);
    }
    if (WEBHOOK_ROUTE.test(text)) add(file, 'webhook-route', 'route path contains "webhook"');
    if (ext === '.sql' && SQL_TABLE.test(text))
      add(file, 'gateway-table', 'webhook/gateway/payment_intent table');
    if (ext === '.prisma' && PRISMA_MODEL.test(text))
      add(file, 'gateway-model', 'webhook/gateway model');
  }
  return violations;
}

const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (invokedDirectly) {
  const args = process.argv.slice(2);
  const rootIdx = args.indexOf('--root');
  const root = resolve(rootIdx >= 0 ? args[rootIdx + 1] : process.cwd());
  const violations = scan(root);
  if (args.includes('--json')) {
    console.log(JSON.stringify({ root, violations }, null, 2));
  } else if (violations.length === 0) {
    console.log('policy-check: OK (no payment gateway, payment API or webhook found)');
  } else {
    console.error(`policy-check: FAILED with ${violations.length} violation(s)`);
    for (const v of violations) console.error(`  [${v.rule}] ${v.file} - ${v.detail}`);
  }
  process.exit(violations.length === 0 ? 0 : 1);
}
