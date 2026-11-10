import { describe, expect, it } from 'vitest';
import { defaultUiPreferences } from '@dinevo/shared-types';
import { parseUiPreferences } from './index';

describe('parseUiPreferences', () => {
  it('accepts valid preferences', () => {
    const value = { locale: 'ur', theme: 'dark', motion: 'reduced', sidebarCollapsed: true };
    expect(parseUiPreferences(value)).toEqual(value);
  });

  it('falls back to defaults for garbage input', () => {
    expect(parseUiPreferences(null)).toEqual(defaultUiPreferences);
    expect(parseUiPreferences('<script>')).toEqual(defaultUiPreferences);
  });

  it('repairs only the invalid fields', () => {
    expect(parseUiPreferences({ locale: 'ur', theme: 'neon', sidebarCollapsed: 'yes' })).toEqual({
      ...defaultUiPreferences,
      locale: 'ur',
    });
  });
});
