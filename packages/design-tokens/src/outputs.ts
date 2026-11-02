import { resolve } from 'node:path';
import { generateCss, generateTailwindTheme } from './generate/css';
import { generateDart } from './generate/dart';
import { generateJson } from './generate/json';

export const ROOT = resolve(__dirname, '../../..');
const PKG = resolve(__dirname, '..');

export interface GeneratedOutput {
  path: string;
  content: () => string;
}

export const OUTPUTS: GeneratedOutput[] = [
  { path: resolve(PKG, 'generated/tokens.css'), content: generateCss },
  { path: resolve(PKG, 'generated/tailwind-theme.css'), content: generateTailwindTheme },
  { path: resolve(PKG, 'generated/tokens.json'), content: generateJson },
  {
    path: resolve(ROOT, 'packages/mobile_core/lib/src/theme/generated/cafe_tokens.dart'),
    content: generateDart,
  },
];
