import { useEffect, useState } from 'react';
import { STATS, type RolledStats } from '@sketchmon/shared';

const SPIN_MS = 1000;

/**
 * ~1 s spin, then shows the stats the server returned. The faces shown while spinning are only
 * decoration: the real numbers always come from the server (spec section 8).
 */
export function DiceRoll({ stats }: { stats: RolledStats | undefined }) {
  const [spinning, setSpinning] = useState(false);
  const [faces, setFaces] = useState<RolledStats>({ hp: 0, str: 0, spd: 0 });

  useEffect(() => {
    if (!stats) return;
    setSpinning(true);
    const tick = setInterval(() => {
      setFaces({
        hp: STATS.hpBase + 1 + Math.floor(Math.random() * STATS.hpDie),
        str: 1 + Math.floor(Math.random() * STATS.strDie),
        spd: 1 + Math.floor(Math.random() * STATS.spdDie),
      });
    }, 70);
    const stop = setTimeout(() => {
      clearInterval(tick);
      setSpinning(false);
    }, SPIN_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(stop);
    };
  }, [stats]);

  const shown = !stats ? null : spinning ? faces : stats;
  const cell = (k: string, v: number | undefined) => (
    <div className={`stat${spinning ? ' spinning' : ''}`}>
      <div className="k">{k}</div>
      <div className="v">{v ?? '–'}</div>
    </div>
  );
  return (
    <div className="statcard" aria-live="polite" aria-busy={spinning}>
      {cell('HP', shown?.hp)}
      {cell('STR', shown?.str)}
      {cell('SPD', shown?.spd)}
    </div>
  );
}
