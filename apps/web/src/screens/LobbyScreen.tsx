import { useState } from 'react';
import { PLAYERS_PER_MATCH, type RoomState } from '@sketchmon/shared';
import { PlayerSeats } from '../components/PlayerSeats';
import { platform } from '../lib/platform';
import { useEmit } from '../lib/useEmit';

/** Public link that joins this room, e.g. https://sketchmon.app/#/join/KXRT */
function joinLink(code: string) {
  const base = (import.meta.env.VITE_WEB_URL as string | undefined) || `${location.origin}${location.pathname}`;
  return `${base.replace(/\/$/, '')}/#/join/${code}`;
}

export function LobbyScreen({ room }: { room: RoomState }) {
  const start = useEmit();
  const [copied, setCopied] = useState(false);
  const me = room.players.find((p) => p.userId === room.me.userId);
  const full = room.players.length === PLAYERS_PER_MATCH;
  const link = joinLink(room.code);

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
    <div className="stack">
      <section className="card center stack">
        <span className="muted">Room code</span>
        <div className="room-code" aria-label={`Room code ${room.code.split('').join(' ')}`}>
          {room.code}
        </div>
        {platform.supportsQrJoin && (
          <div className="row" style={{ justifyContent: 'center' }}>
            {/* TODO (Role D): JoinQR with qrcode.react next to this button */}
            <button className="btn secondary small" onClick={copy}>
              {copied ? 'Copied!' : 'Copy join link'}
            </button>
          </div>
        )}
      </section>

      <section className="stack">
        <h2>
          Players {room.players.length}/{PLAYERS_PER_MATCH}
        </h2>
        <PlayerSeats players={room.players} meId={room.me.userId} />
      </section>

      {me?.isHost ? (
        <button className="btn block" disabled={!full || start.busy} onClick={() => start.emit('game:start', {})}>
          {full ? 'Start game' : `Waiting for ${PLAYERS_PER_MATCH - room.players.length} more…`}
        </button>
      ) : (
        <p className="center muted">Waiting for the host to start…</p>
      )}
      {start.error && <p className="error center">{start.error}</p>}
    </div>
  );
}
