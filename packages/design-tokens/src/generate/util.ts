import { hexToRgb } from '../contrast';

export const GENERATED_NOTICE =
  'GENERATED FILE. DO NOT EDIT BY HAND. Source: packages/design-tokens. ' +
  'Run `pnpm --filter @cafeos/design-tokens generate`.';

export function kebab(name: string): string {
  return name.replace(/([A-Z])/g, '-$1').toLowerCase();
}

export function pascal(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** "rgba(17, 24, 39, 0.5)" -> [17, 24, 39, 0.5] */
export function parseRgba(value: string): [number, number, number, number] {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(value);
  if (!m) throw new Error(`Unsupported colour: ${value}`);
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
}

export function dartColor(value: string): string {
  if (value.startsWith('#')) {
    const [r, g, b] = hexToRgb(value);
    const h = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
    return `Color(0xFF${h(r)}${h(g)}${h(b)})`;
  }
  const [r, g, b, a] = parseRgba(value);
  return `Color.fromRGBO(${r}, ${g}, ${b}, ${a})`;
}

export function cssShadow(
  level: { y: number; blur: number; spread: number; opacity: number },
  rgb: string,
): string {
  return `0 ${level.y}px ${level.blur}px ${level.spread}px rgb(${rgb} / ${level.opacity})`;
}
