import { describe, expect, it } from 'vitest';
import { actionNames, onAction, tokens } from './index';

const luminance = (hex: string): number => {
  const channels = [0, 1, 2].map((i) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe('design tokens', () => {
  it('contains the required brand palette', () => {
    expect(tokens.color.brand).toEqual({
      violet: '#6C4CF1',
      purple: '#8B5CF6',
      pink: '#EC4899',
      blue: '#2563EB',
    });
    expect(tokens.color.background).toEqual({ dark: '#111827', light: '#F8FAFC' });
  });

  it('defines every required action colour', () => {
    expect([...actionNames].sort()).toEqual(
      ['add', 'approve', 'cancel', 'delete', 'edit', 'export', 'print', 'save', 'search'].sort(),
    );
  });

  it.each(actionNames)('label on the "%s" button meets WCAG AA contrast (4.5:1)', (name) => {
    expect(contrast(tokens.color.action[name], onAction[name])).toBeGreaterThanOrEqual(4.5);
  });
});
