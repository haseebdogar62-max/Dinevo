import { describe, expect, it } from 'vitest';
import { desktopRuntimeInfoSchema } from './index';

describe('desktopRuntimeInfoSchema', () => {
  it('accepts the shape the Rust command returns', () => {
    const reply = { appVersion: '0.1.0', tauriVersion: '2.0.0', os: 'windows', arch: 'x86_64' };
    expect(desktopRuntimeInfoSchema.parse(reply)).toEqual(reply);
  });
  it('rejects incomplete replies', () => {
    expect(desktopRuntimeInfoSchema.safeParse({ os: 'windows' }).success).toBe(false);
  });
});
