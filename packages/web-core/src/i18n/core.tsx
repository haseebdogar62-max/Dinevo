'use client';

import { useCallback } from 'react';
import { useTheme, type Locale } from '@cafeos/design-system';

/** Maps every translatable string, typed so a missing Urdu key is a compile error. */
export type DeepString<T> = { [K in keyof T]: T[K] extends string ? string : DeepString<T[K]> };

type Prev = [never, 0, 1, 2, 3, 4];
/** Dot-separated keys of a nested dictionary ("account.devices.title"), up to five levels deep. */
export type Paths<T, D extends number = 4> = [D] extends [never]
  ? never
  : T extends string
    ? never
    : {
        [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K], Prev[D]>}`;
      }[keyof T & string];

function lookup(obj: unknown, path: string): string | undefined {
  let cur: unknown = obj;
  for (const part of path.split('.')) {
    if (cur && typeof cur === 'object' && part in cur) cur = (cur as Record<string, unknown>)[part];
    else return undefined;
  }
  return typeof cur === 'string' ? cur : undefined;
}

export type Vars = Record<string, string | number>;

export function translate<M>(
  messages: Record<Locale, M>,
  locale: Locale,
  key: Paths<M>,
  vars?: Vars,
): string {
  const text = lookup(messages[locale], key) ?? lookup(messages.en, key) ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : text;
}

/** Builds a `useT()` hook for one dictionary. Reads the locale from the design-system provider. */
export function createUseT<M>(messages: Record<Locale, M>) {
  return function useT() {
    const { locale } = useTheme();
    const t = useCallback(
      (key: Paths<M>, vars?: Vars) => translate(messages, locale, key, vars),
      [locale],
    );
    return t;
  };
}
