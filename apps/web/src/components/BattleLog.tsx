import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';

/** Showdown-style battle log: turn headers with a grey bar, newest at the bottom, auto-scrolling. */
export function BattleLog() {
  const lines = useStore((s) => s.battleLog);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
  }, [lines]);
  return (
    <div className="sd-log" ref={ref} aria-live="polite" aria-label="Battle log">
      {lines.length === 0 ? (
        <p className="sd-log-empty">The battle log will appear here.</p>
      ) : (
        lines.map((l) =>
          l.tone === 'turn' ? (
            <h2 key={l.id} className="sd-log-turn">
              {l.text}
            </h2>
          ) : (
            <div key={l.id} className={`sd-log-line ${l.tone}`}>
              {l.text}
            </div>
          ),
        )
      )}
    </div>
  );
}
