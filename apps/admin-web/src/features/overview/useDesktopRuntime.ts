import { useEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import {
  desktopCommands,
  desktopRuntimeInfoSchema,
  type DesktopRuntimeInfo,
} from '@dinevo/api-contracts';

export type DesktopRuntime =
  | { kind: 'browser' }
  | { kind: 'loading' }
  | { kind: 'desktop'; info: DesktopRuntimeInfo }
  | { kind: 'error'; message: string };

/** Detects whether the admin app runs in a browser or inside the Tauri desktop shell. */
export function useDesktopRuntime(): DesktopRuntime {
  const [runtime, setRuntime] = useState<DesktopRuntime>(() =>
    isTauri() ? { kind: 'loading' } : { kind: 'browser' },
  );

  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    invoke(desktopCommands.getRuntimeInfo)
      .then((reply) => {
        if (cancelled) return;
        const parsed = desktopRuntimeInfoSchema.safeParse(reply);
        setRuntime(
          parsed.success
            ? { kind: 'desktop', info: parsed.data }
            : { kind: 'error', message: 'Desktop shell returned an unexpected reply.' },
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setRuntime({
          kind: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return runtime;
}
