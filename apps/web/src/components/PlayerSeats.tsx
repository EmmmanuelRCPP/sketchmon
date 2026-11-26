import { PLAYERS_PER_MATCH, type PlayerPublic } from '@sketchmon/shared';

/** 4 seats with username, host crown, connected dot and a done check. */
export function PlayerSeats({ players, meId, showDone = false }: { players: PlayerPublic[]; meId: string; showDone?: boolean }) {
  const seats = Array.from({ length: PLAYERS_PER_MATCH }, (_, i) => players.find((p) => p.seat === i));
  return (
    <div className="seats">
      {seats.map((p, i) =>
        p ? (
          <div key={i} className={`seat filled${p.userId === meId ? ' me' : ''}`}>
            <span className={`dot${p.connected ? '' : ' off'}`} title={p.connected ? 'Connected' : 'Reconnecting'} />
            {showDone && p.done && <span className="check" aria-label="done">✓</span>}
            <span className="name">
              {p.isHost && <span title="Host">👑 </span>}
              {p.username}
            </span>
            <span className="meta">{p.userId === meId ? 'You' : `Seat ${i + 1}`}</span>
          </div>
        ) : (
          <div key={i} className="seat">
            <span className="meta">Waiting…</span>
          </div>
        ),
      )}
    </div>
  );
}
