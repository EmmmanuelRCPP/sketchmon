import type { RoomState } from '@sketchmon/shared';
import { CreatureCard } from '../components/CreatureCard';
import { platform } from '../lib/platform';
import { useEmit } from '../lib/useEmit';

const ENDED_BY = { knockout: 'Last one standing', timer: 'Time ran out', forfeit: 'Everyone else left' } as const;

export function ResultsScreen({ room, onLeave }: { room: RoomState; onLeave: () => void }) {
  const again = useEmit();
  const meId = room.me.userId;
  const me = room.players.find((p) => p.userId === meId);
  const results = room.results;
  const name = (id: string) => room.players.find((p) => p.userId === id)?.username ?? '?';
  const winners = results?.winnerIds ?? [];
  const iWon = winners.includes(meId);

  const headline = winners.length === 0 ? 'No winner' : iWon ? (winners.length > 1 ? 'You tied for the win!' : 'You win!') : `${winners.map(name).join(' & ')} ${winners.length > 1 ? 'win' : 'wins'}!`;

  const ordered = [...room.creatures].sort((a, b) => {
    const sa = room.players.find((p) => p.userId === a.ownerId)?.seat ?? 0;
    const sb = room.players.find((p) => p.userId === b.ownerId)?.seat ?? 0;
    return sa - sb || a.round - b.round;
  });

  return (
    <div className="stack">
      <div className="banner win">
        <div className="label">{results ? ENDED_BY[results.endedBy] : ''}</div>
        <h1 style={{ margin: 0 }}>
          <span aria-hidden>🏆</span> {headline}
        </h1>
      </div>

      <div className="row" style={{ justifyContent: 'center' }}>
        {me?.isHost ? (
          <button className="btn" onClick={() => again.emit('game:playAgain', {})} disabled={again.busy}>
            Play again
          </button>
        ) : (
          <span className="on-bg muted">Waiting for the host to play again…</span>
        )}
        <button className="btn secondary" onClick={onLeave}>
          Leave
        </button>
      </div>
      {again.error && <p className="error center">{again.error}</p>}

      <h2 className="on-bg" style={{ marginTop: 12 }}>
        All creatures
      </h2>
      <div className="grid">
        {ordered.map((c) => (
          <div key={c.id} className="stack" style={{ gap: 6 }}>
            <CreatureCard creature={c} owner={name(c.ownerId)} />
            <div className="row" style={{ gap: 6 }}>
              <button className="btn secondary small grow" onClick={() => platform.saveCreature(c)}>
                Save
              </button>
              <button className="btn secondary small grow" onClick={() => platform.shareCreature(c)}>
                Share
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
