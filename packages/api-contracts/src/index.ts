import { z } from 'zod';

/**
 * Contract for the Tauri command `get_runtime_info` (apps/admin-desktop/src-tauri/src/lib.rs).
 * The web side validates the reply with this schema instead of trusting its shape.
 */
export const desktopRuntimeInfoSchema = z.object({
  appVersion: z.string().min(1),
  tauriVersion: z.string().min(1),
  os: z.string().min(1),
  arch: z.string().min(1),
});
export type DesktopRuntimeInfo = z.infer<typeof desktopRuntimeInfoSchema>;

export const desktopCommands = { getRuntimeInfo: 'get_runtime_info' } as const;
