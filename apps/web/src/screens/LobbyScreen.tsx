// Lobby, laid out like Gartic Phone's: players list on the left, room + invite on the right,
// big START button at the bottom.

import { useState } from 'react';
import { PLAYERS_PER_MATCH, type RoomState } from '@sketchmon/shared';
import { Avatar } from '../components/Gartic';
import { platform } from '../lib/platform';
import { useEmit } from '../lib/useEmit';

/** Public link that joins this room, e.g. https://sketchmon.app/#/join/KXRT */
function joinLink(code: string) {
  const base = (import.meta.env.VITE_WEB_URL as string | undefined) || `${location.origin}${location.pathname}`;
  return `${base.replace(/\/$/, '')}/#/join/${code}`;
}

const STEPS = [
  { icon: '✍️', title: 'Write', text: 'Everyone writes a creature prompt.' },
  { icon: '🎨', title: 'Draw ×3', text: "Draw, name and roll the other players' prompts." },
  { icon: '⚔️', title: 'Battle', text: 'Your 3 drawings fight. Last one standing wins.' },
];

export function LobbyScreen({ room }: { room: RoomState }) {
  const start = useEmit();
  const [copied, setCopied] = useState(false);
  const me = room.players.find((p) => p.userId === room.me.userId);
  const full = room.players.length === PLAYERS_PER_MATCH;
  const link = joinLink(room.code);
  const seats = Array.from({ length: PLAYERS_PER_MATCH }, (_, i) => room.players.find((p) => p.seat === i));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt('Copy this link:', link);
    }
  };

  return (
    <div className="gp-lobby">
      <section className="gp-panel gp-players" aria-label="Players">
        <h2 className="gp-panel-title">
          Players <span>{room.players.length}/{PLAYERS_PER_MATCH}</span>
        </h2>
        <ul className="gp-player-list">
          {seats.map((p, i) =>
            p ? (
              <li key={p.userId} className={`gp-player${p.userId === room.me.userId ? ' me' : ''}`}>
                <Avatar player={p} />
                <span className="gp-player-name">{p.username}</span>
                {p.isHost && (
                  <span className="gp-crown" title="Host">
                    👑
                  </span>
                )}
                {p.userId === room.me.userId && <span className="gp-you">You</span>}
                {!p.connected && <span className="gp-off">reconnecting…</span>}
              </li>
            ) : (
              <li key={`empty-${i}`} className="gp-player empty">
                <span className="gp-avatar ghost" aria-hidden />
                <span className="gp-player-name">Empty</span>
              </li>
            ),
          )}
        </ul>
      </section>

      <section className="gp-panel gp-room" aria-label="Room">
        <h2 className="gp-panel-title">Room code</h2>
        <div className="gp-code" aria-label={`Room code ${room.code.split('').join(' ')}`}>
          {room.code.split('').map((ch, i) => (
            <span key={i}>{ch}</span>
          ))}
        </div>
        <p className="gp-sub">Share the code, or send the link so friends can join.</p>

        <ol className="gp-howto">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="gp-howto-icon" aria-hidden>
                {s.icon}
              </span>
              <span>
                <strong>
                  {i + 1}. {s.title}
                </strong>
                <br />
                {s.text}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="gp-bottom-bar">
        {platform.supportsQrJoin && (
          <button className="gp-btn" onClick={copy}>
            <span aria-hidden>🔗</span> {copied ? 'Copied!' : 'Invite'}
          </button>
        )}
        {me?.isHost ? (
          <button className="gp-btn primary" disabled={!full || start.busy} onClick={() => start.emit('game:start', {})}>
            <span aria-hidden>▶</span> {full ? 'Start' : `Waiting for ${PLAYERS_PER_MATCH - room.players.length} more…`}
          </button>
        ) : (
          <span className="gp-wait">Waiting for the host to start…</span>
        )}
      </div>
      {start.error && <p className="gp-error">{start.error}</p>}
    </div>
  );
}
