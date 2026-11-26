import { useEffect, useState } from 'react';
import type { BattleAction, Creature, RoomState } from '@sketchmon/shared';
import { BattleLog } from '../components/BattleLog';
import { CreatureCard } from '../components/CreatureCard';
import { Timer } from '../components/Timer';
import { platform } from '../lib/platform';
import { useEmit } from '../lib/useEmit';
import { useStore } from '../store/useStore';

export function BattleScreen({ room }: { room: RoomState }) {
  const battle = room.battle!;
  const playing = useStore((s) => s.playing);
  const send = useEmit();
  const [sentTurn, setSentTurn] = useState(0);

  const meId = room.me.userId;
  const me = room.players.find((p) => p.userId === meId);
  const spectating = me?.eliminated ?? true;
  const opponents = room.players.filter((p) => p.userId !== meId).sort((a, b) => a.seat - b.seat);
  const rosterOf = (pid: string) => room.creatures.filter((c) => c.ownerId === pid).sort((a, b) => a.round - b.round);
  const activeOf = (pid: string): Creature | undefined => room.creatures.find((c) => c.id === battle.active[pid]);

  const myActive = activeOf(meId);
  const myBench = rosterOf(meId).filter((c) => c.id !== myActive?.id);
  const acted = sentTurn === battle.turn || !battle.waitingOn.includes(meId);
  const canAct = !spectating && !acted && !playing && !send.busy;

  const act = async (action: BattleAction) => {
    if (!canAct) return;
    const turn = battle.turn;
    if (await send.emit('battle:action', { turn, action })) setSentTurn(turn);
  };

  // Windows keyboard shortcuts (spec section 9): 1/2/3 target, Shift+1/2 switch to bench.
  useEffect(() => {
    if (!platform.supportsShortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.code.replace('Digit', ''));
      if (!n) return;
      if (e.shiftKey) {
        const c = myBench.filter((b) => b.hp > 0)[n - 1];
        if (c) void act({ kind: 'switch', creatureId: c.id });
      } else {
        const o = opponents.filter((p) => !p.eliminated)[n - 1];
        if (o) void act({ kind: 'attack', targetPlayerId: o.userId });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const status = spectating
    ? 'You are out — spectating.'
    : playing
      ? 'Resolving the turn…'
      : acted
        ? `Waiting for ${battle.waitingOn.length} player${battle.waitingOn.length === 1 ? '' : 's'}…`
        : 'Pick a target to attack, or switch creatures.';

  return (
    <div className="battle">
      <div className="battle-main stack">
        <div className="row spread">
          <h2 style={{ margin: 0 }}>Turn {battle.turn}</h2>
          <div className="row">
            {!playing && !spectating && !acted && <Timer endsAt={battle.turnEndsAt} label="Turn" />}
            <Timer endsAt={battle.battleEndsAt} label="Battle" />
          </div>
        </div>

        {spectating && <div className="banner spectator">All your creatures are KO'd. You're spectating.</div>}

        <section className="opponents" aria-label="Opponents">
          {opponents.map((p) => {
            const c = activeOf(p.userId);
            const alive = rosterOf(p.userId).filter((x) => x.hp > 0).length;
            return (
              <div key={p.userId} className="opponent">
                <div className="player-label">
                  <span>{p.username}</span>
                  <span className="muted">{p.eliminated ? 'out' : `${alive}/3 left`}</span>
                </div>
                {c && (
                  <CreatureCard
                    creature={c}
                    variant="target"
                    onClick={() => act({ kind: 'attack', targetPlayerId: p.userId })}
                    disabled={!canAct || p.eliminated}
                  />
                )}
              </div>
            );
          })}
        </section>

        <p className="actions-hint center muted" aria-live="polite">
          {status}
        </p>
        {send.error && <p className="error center">{send.error}</p>}

        <section className="my-side" aria-label="Your creatures">
          <div>
            <div className="player-label" style={{ fontWeight: 700, marginBottom: 4 }}>
              Your active creature
            </div>
            {myActive && <CreatureCard creature={myActive} variant="active" />}
          </div>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Bench</div>
            <div className="bench-list">
              {myBench.map((c) => (
                <div key={c.id} className="bench-item">
                  <CreatureCard creature={c} variant="bench" />
                  <button
                    className="btn secondary small"
                    disabled={!canAct || c.hp <= 0}
                    onClick={() => act({ kind: 'switch', creatureId: c.id })}
                  >
                    {c.hp <= 0 ? 'KO' : 'Switch'}
                  </button>
                </div>
              ))}
            </div>
            <p className="muted small">Switching uses up your attack for this turn.</p>
          </div>
        </section>
      </div>

      <aside className="battle-side">
        <h3>Battle log</h3>
        <BattleLog />
      </aside>
    </div>
  );
}
