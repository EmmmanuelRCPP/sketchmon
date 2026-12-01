// Small building blocks for the Gartic Phone-style pre-battle screens (Lobby, Prompt, Draw):
// a round countdown clock, player avatars, the "2/4" step chip and the who's-done strip.

import { useRef } from 'react';
import type { PlayerPublic } from '@sketchmon/shared';
import { useSecondsLeft } from './Timer';

const SEAT_COLORS = ['#ff6b6b', '#ffc93c', '#4ecb71', '#4d96ff'];

export function Avatar({ player, size = 44 }: { player: Pick<PlayerPublic, 'username' | 'seat'>; size?: number }) {
  return (
    <span
      className="gp-avatar"
      style={{ width: size, height: size, fontSize: size * 0.45, background: SEAT_COLORS[player.seat % SEAT_COLORS.length] }}
      aria-hidden
    >
      {player.username.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Circular countdown like Gartic Phone's clock. The ring empties as the deadline approaches. */
export function RingTimer({ endsAt, size = 64 }: { endsAt: number | null | undefined; size?: number }) {
  const secs = useSecondsLeft(endsAt);
  const total = useRef<{ endsAt: number; total: number } | null>(null);
  if (!endsAt) return null;
  if (!total.current || total.current.endsAt !== endsAt) total.current = { endsAt, total: Math.max(1, secs) };
  const frac = Math.max(0, Math.min(1, secs / total.current.total));
  const left = Math.ceil(secs);
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className={`gp-clock${left <= 10 ? ' urgent' : ''}`} style={{ width: size, height: size }} role="timer" aria-label={`${left} seconds left`}>
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
        <circle cx="32" cy="32" r={r} className="gp-clock-track" />
        <circle
          cx="32"
          cy="32"
          r={r}
          className="gp-clock-ring"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          transform="rotate(-90 32 32)"
        />
      </svg>
      <span className="gp-clock-text">{left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : left}</span>
    </div>
  );
}

export function StepChip({ step, total }: { step: number; total: number }) {
  return (
    <span className="gp-step-chip" aria-label={`Step ${step} of ${total}`}>
      {step}/{total}
    </span>
  );
}

/** Avatars with a check on everyone who has submitted, plus a "2/4 done" count. */
export function DoneStrip({ players, meId }: { players: PlayerPublic[]; meId: string }) {
  const done = players.filter((p) => p.done).length;
  return (
    <div className="gp-done-strip">
      <div className="gp-done-avatars">
        {[...players]
          .sort((a, b) => a.seat - b.seat)
          .map((p) => (
            <div key={p.userId} className={`gp-done-player${p.done ? ' done' : ''}`} title={p.username}>
              <Avatar player={p} size={40} />
              {p.done && <span className="gp-done-check">✔</span>}
              <span className="gp-done-name">{p.userId === meId ? 'You' : p.username}</span>
            </div>
          ))}
      </div>
      <span className="gp-done-count">
        {done}/{players.length} done
      </span>
    </div>
  );
}
