'use client';

import { useEffect, useState } from 'react';

/**
 * Keeps an element mounted while its exit animation plays.
 * `state` drives a `data-state` attribute that the CSS animates.
 */
export function usePresence(
  open: boolean,
  exitMs: number,
): { mounted: boolean; state: 'open' | 'closed' } {
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const id = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(id);
  }, [open, exitMs]);

  return { mounted: open || mounted, state: open ? 'open' : 'closed' };
}
