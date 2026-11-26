import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';

/** Renders the battle events as lines, newest at the bottom, auto-scrolling. */
export function BattleLog() {
  const lines = useStore((s) => s.battleLog);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
  }, [lines]);
  return (
    <div className="log" ref={ref} aria-live="polite" aria-label="Battle log">
      {lines.length === 0 ? (
        <p className="muted small">The battle log will appear here.</p>
      ) : (
        <ol>
          {lines.map((l) => (
            <li key={l.id} className={l.tone}>
              {l.text}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
