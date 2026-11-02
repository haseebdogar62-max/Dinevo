import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { OUTPUTS, ROOT } from './outputs';

function main(): void {
  const check = process.argv.includes('--check');
  let drift = 0;
  for (const out of OUTPUTS) {
    const next = out.content().replace(/\n*$/, '\n');
    const rel = out.path.replace(`${ROOT}/`, '');
    if (check) {
      const current = existsSync(out.path) ? readFileSync(out.path, 'utf8') : null;
      if (current !== next) {
        drift += 1;
        process.stderr.write(`DRIFT: ${rel} is out of date. Run the generator.\n`);
      }
    } else {
      mkdirSync(dirname(out.path), { recursive: true });
      writeFileSync(out.path, next);
      process.stdout.write(`wrote ${rel}\n`);
    }
  }
  if (check) {
    if (drift > 0) process.exit(1);
    process.stdout.write('generated design-token files are up to date\n');
  }
}

main();
