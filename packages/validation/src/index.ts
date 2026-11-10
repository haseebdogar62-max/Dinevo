import { z } from 'zod';
import {
  defaultUiPreferences,
  locales,
  motionModes,
  themeModes,
  type UiPreferences,
} from '@dinevo/shared-types';

export const uiPreferencesSchema = z.object({
  locale: z.enum(locales),
  theme: z.enum(themeModes),
  motion: z.enum(motionModes),
  sidebarCollapsed: z.boolean(),
});

/**
 * Reads preferences that came from untrusted storage (localStorage can be edited by anyone).
 * Each invalid field falls back to its default instead of crashing the app.
 */
export function parseUiPreferences(input: unknown): UiPreferences {
  const source: Record<string, unknown> =
    typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
  const pick = <K extends keyof UiPreferences>(key: K): UiPreferences[K] => {
    const result = uiPreferencesSchema.shape[key].safeParse(source[key]);
    return result.success ? (result.data as UiPreferences[K]) : defaultUiPreferences[key];
  };
  return {
    locale: pick('locale'),
    theme: pick('theme'),
    motion: pick('motion'),
    sidebarCollapsed: pick('sidebarCollapsed'),
  };
}
