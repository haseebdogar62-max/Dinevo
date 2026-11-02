'use client';

import { useCallback } from 'react';
import { useT } from '../i18n';

const BUILT_IN = ['OWNER', 'MANAGER', 'STAFF'] as const;
const PLATFORM = ['SUPER_ADMIN', 'SUPPORT', 'BILLING'] as const;

/** Built-in roles are translated; custom roles (later phases) show the name the owner gave them. */
export function useRoleLabel() {
  const t = useT();
  return useCallback(
    (code: string, apiName?: string): string =>
      (BUILT_IN as readonly string[]).includes(code)
        ? t(`roles.${code as (typeof BUILT_IN)[number]}`)
        : (apiName ?? code),
    [t],
  );
}

export function usePlatformRoleLabel() {
  const t = useT();
  return useCallback(
    (code: string): string =>
      (PLATFORM as readonly string[]).includes(code)
        ? t(`platformRoles.${code as (typeof PLATFORM)[number]}`)
        : code,
    [t],
  );
}
