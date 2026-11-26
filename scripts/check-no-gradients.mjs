// Dinevo design rule: solid colours only. Fails if any gradient appears in source files.
// Usage: node scripts/check-no-gradients.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const skipDirs = new Set([
  'node_modules',
  'dist',
  'build',
  'target',
  'gen',
  '.git',
  '.dart_tool',
  '.gradle',
  'coverage',
]);
const extensions = /\.(css|scss|ts|tsx|js|mjs|jsx|html|svg|dart|json|xml)$/;
const patterns = [
  [/(linear|radial|conic)-gradient\s*\(/i, 'CSS gradient'],
  [/<(linear|radial)Gradient\b/, 'SVG gradient'],
  [/\bbg-(linear|radial|conic|gradient)-/, 'Tailwind gradient class'],
  [
    /\b(from|via|to)-(brand|accent|action|white|black|transparent|\w+-\d{2,3})\b(?=[^'"`]*['"`])/,
    'Tailwind gradient stop',
  ],
  [/\b(Linear|Radial|Sweep)Gradient\s*\(/, 'Flutter gradient'],
];
const ignore = new Set(['scripts/check-no-gradients.mjs']);

const problems = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (!skipDirs.has(name)) walk(path);
      continue;
    }
    const rel = relative(root, path).replaceAll('\\', '/');
    if (!extensions.test(name) || ignore.has(rel) || name === 'pnpm-lock.yaml') continue;
    readFileSync(path, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        for (const [pattern, label] of patterns) {
          if (pattern.test(line)) problems.push(`${rel}:${index + 1}  ${label}: ${line.trim()}`);
        }
      });
  }
}
walk(root);

if (problems.length > 0) {
  console.error('Gradients are not allowed in Dinevo (solid colours only):\n');
  for (const problem of problems) console.error('  ' + problem);
  process.exit(1);
}
console.log('No gradients found.');
