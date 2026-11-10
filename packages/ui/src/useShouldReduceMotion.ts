import { usePreferences } from './preferences';
import { useMediaQuery } from './useMediaQuery';

/** True when animations should be skipped (user setting, or the device setting when on "system"). */
export function useShouldReduceMotion(): boolean {
  const motion = usePreferences((state) => state.motion);
  const deviceReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return motion === 'reduced' || (motion === 'system' && deviceReduced);
}
