import type { ReactNode } from 'react';

export function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="story-section">
      <h2>{title}</h2>
      {note ? <p className="story-note">{note}</p> : null}
      {children}
    </section>
  );
}

export const Row = ({ children }: { children: ReactNode }) => (
  <div className="story-row">{children}</div>
);
export const Grid = ({ children, wide }: { children: ReactNode; wide?: boolean }) => (
  <div className={wide ? 'story-grid story-grid--wide' : 'story-grid'}>{children}</div>
);

/** Sample figures used only by the gallery to show component states. Apps never use these. */
export const SAMPLE_NOTE =
  'Sample data for the gallery only. Product screens show real data or a designed empty state.';
