import { useEffect, useState } from 'react';
import { animate } from 'motion/react';
import { useShouldReduceMotion } from '@dinevo/ui';

/** Counts up to `value` once. Shows the final value immediately when motion is reduced. */
export function AnimatedNumber({ value }: { value: number }) {
  const reduce = useShouldReduceMotion();
  const [animated, setAnimated] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, value, {
      duration: 0.9,
      ease: 'easeOut',
      onUpdate: (latest) => {
        setAnimated(Math.round(latest));
      },
    });
    return () => {
      controls.stop();
    };
  }, [value, reduce]);

  return <span className="tabular-nums">{reduce ? value : animated}</span>;
}
