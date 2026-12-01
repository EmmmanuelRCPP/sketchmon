import { useEffect, useRef, useState } from 'react';
import { game } from '../lib/game';
import { navigate } from '../lib/router';
import { useStore } from '../store/useStore';
import { BattleScreen } from './BattleScreen';
import { DrawScreen } from './DrawScreen';
import { LobbyScreen } from './LobbyScreen';
import { PromptScreen } from './PromptScreen';
import { ResultsScreen } from './ResultsScreen';

/** #/room/:code — renders whatever phase the latest room:state says. */
export function RoomScreen({ code }: { code: string }) {
  const room = useStore((s) => s.room);
  const [joinError, setJoinError] = useState<string | null>(null);
  const triedJoin = useRef(false);
  const inThisRoom = room?.code === code;

  // Opened the URL directly (refresh, shared link): join the room once.
  useEffect(() => {
    if (inThisRoom || triedJoin.current) return;
    triedJoin.current = true;
    void game.emitAck('room:join', { code }).then((res) => {
      if (!res.ok) setJoinError(res.error.message);
    });
  }, [code, inThisRoom]);

  const leave = async (ask: boolean) => {
    if (ask && !window.confirm('Leave match?')) return;
    navigate('/', { replace: true });
    await game.emitAck('room:leave', {});
  };

  if (!inThisRoom || !room) {
    return (
      <main className="page narrow center stack">
        {joinError ? (
          <>
            <h2 className="on-bg">Couldn't join {code}</h2>
            <p className="error on-bg">{joinError}</p>
            <button className="btn" onClick={() => navigate('/', { replace: true })}>
              Back home
            </button>
          </>
        ) : (
          <p className="on-bg muted">Joining room {code}…</p>
        )}
      </main>
    );
  }

  const inMatch = room.phase !== 'lobby' && room.phase !== 'results';
  // Pre-battle phases use the Gartic Phone look, the battle uses the Pokémon Showdown look.
  const theme = room.phase === 'battle' ? 'sd' : room.phase === 'results' ? 'plain' : 'gp';

  return (
    <main className={`room room-${theme} phase-${room.phase}`}>
      <div className="room-inner">
        <div className="room-bar">
          <span className="room-bar-title">
            {room.phase === 'battle' ? 'Battle · ' : ''}Room <strong>{room.code}</strong>
          </span>
          {room.phase !== 'results' && (
            <button className="room-leave" onClick={() => leave(inMatch)}>
              {room.phase === 'battle' ? 'Forfeit' : 'Leave'}
            </button>
          )}
        </div>
        {room.phase === 'lobby' && <LobbyScreen room={room} />}
        {room.phase === 'prompt' && <PromptScreen room={room} />}
        {room.phase === 'draw' && <DrawScreen key={room.round} room={room} />}
        {room.phase === 'battle' && room.battle && <BattleScreen room={room} />}
        {room.phase === 'results' && <ResultsScreen room={room} onLeave={() => leave(false)} />}
      </div>
    </main>
  );
}
