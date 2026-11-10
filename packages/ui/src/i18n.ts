import type { Locale } from '@dinevo/shared-types';
import { usePreferences } from './preferences';

export type Messages<K extends string> = Record<Locale, Record<K, string>>;

/** Returns the message table for the active language. Keys are checked by TypeScript. */
export function useMessages<K extends string>(messages: Messages<K>): Record<K, string> {
  const locale = usePreferences((state) => state.locale);
  return messages[locale];
}
