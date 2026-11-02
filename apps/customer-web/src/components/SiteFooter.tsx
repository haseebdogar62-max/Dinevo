'use client';

import { useAppT } from '@/messages';

export function SiteFooter() {
  const at = useAppT();
  return (
    <footer className="border-t border-line py-8 text-center text-sm text-fg-muted">
      <p>{at('footer.rights')}</p>
    </footer>
  );
}
