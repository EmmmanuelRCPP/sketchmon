// Battle screen, laid out like Pokémon Showdown: the arena on top with cut-out creature sprites
// and floating HP bars, the "What will X do?" control panel under it (attack buttons = one per
// opponent, switch buttons for the bench), and the battle log as a panel on the right.

import { useEffect, useRef, useState } from 'react';
import { typeMultiplier, type BattleAction, type Creature, type PlayerPublic, type RoomState } from '@sketchmon/shared';
import { BattleLog } from '../components/BattleLog';
import { CreatureIcon, CreatureSprite } from '../components/CreatureSprite';
import { TYPE_INFO } from '../components/TypeBadge';
import { Timer, useSecondsLeft } from '../components/Timer';
import { platform } from '../lib/platform';
import { useEmit } from '../lib/useEmit';
import { useStore, type BattleFx } from '../store/useStore';

const EFFECT = { 2: 'Super effective', 1: 'Normal damage', 0.5: 'Not very effective' } as const;

/** Showdown-style status box: name, type, HP bar with percentage (exact HP for your own). */
function StatusBar({ creature: c, mine }: { creature: Creature; mine: boolean }) {
  const pct = c.maxHp > 0 ? Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100)) : 0;
  const tone = pct > 50 ? 'high' : pct > 20 ? 'mid' : 'low';
  return (
    <div className={`sd-statbar${mine ? ' mine' : ''}${c.hp <= 0 ? ' ko' : ''}`}>
      <div className="sd-statbar-name">
        <strong title={c.name}>{c.name}</strong>
        <span className={`sd-type ${c.type}`} title={TYPE_INFO[c.type].label}>
          {TYPE_INFO[c.type].icon}
        </span>
      </div>
      <div className="sd-hpbar" role="meter" aria-label={`${c.name} HP`} aria-valuemin={0} aria-valuemax={c.maxHp} aria-valuenow={c.hp}>
        <div className={`sd-hpbar-fill ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="sd-statbar-hp">{mine ? `${c.hp}/${c.maxHp}` : `${Math.ceil(pct)}%`}</div>
    </div>
  );
}

/** Three little balls per trainer, like Showdown's party indicator. */
function Pips({ roster }: { roster: Creature[] }) {
  return (
    <span className="sd-pips" aria-label={`${roster.filter((c) => c.hp > 0).length} of ${roster.length} left`}>
      {roster.map((c) => (
        <span key={c.id} className={`sd-pip${c.hp <= 0 ? ' down' : ''}`} />
      ))}
    </span>
  );
}

/** Play the current battle event on the sprites: attacker lunges at the target, target shakes. */
function useBattleAnimations(fx: BattleFx | null, field: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!fx || fx.kind !== 'attack' || !field.current) return;
    const el = (id: string) => field.current!.querySelector<HTMLElement>(`[data-creature="${id}"]`);
    const a = el(fx.attackerId);
    const t = el(fx.targetId);
    if (a && t && typeof a.animate === 'function') {
      const ra = a.getBoundingClientRect();
      const rt = t.getBoundingClientRect();
      const dx = (rt.left + rt.width / 2 - (ra.left + ra.width / 2)) * 0.4;
      const dy = (rt.top + rt.height / 2 - (ra.top + ra.height / 2)) * 0.4;
      a.animate(
        [{ transform: 'translate(0,0)' }, { transform: `translate(${dx}px, ${dy}px) scale(1.06)`, offset: 0.35 }, { transform: 'translate(0,0)' }],
        { duration: 420, easing: 'ease-out' },
      );
      t.animate(
        [
          { transform: 'translateX(0)', filter: 'none' },
          { transform: 'translateX(-8px)', filter: 'brightness(2.2)', offset: 0.55 },
          { transform: 'translateX(8px)', filter: 'none', offset: 0.7 },
          { transform: 'translateX(-5px)', filter: 'brightness(2.2)', offset: 0.85 },
          { transform: 'translateX(0)', filter: 'none' },
        ],
        { duration: 520, delay: 120 },
      );
    }
  }, [fx, field]);
}

export function BattleScreen({ room }: { room: RoomState }) {
  const battle = room.battle!;
  const playing = useStore((s) => s.playing);
  const fx = useStore((s) => s.fx);
  const log = useStore((s) => s.battleLog);
  const send = useEmit();
  const [sentTurn, setSentTurn] = useState(0);
  const fieldRef = useRef<HTMLDivElement>(null);
  useBattleAnimations(fx, fieldRef);

  const meId = room.me.userId;
  const me = room.players.find((p) => p.userId === meId);
  const spectating = me?.eliminated ?? true;
  const opponents = room.players.filter((p) => p.userId !== meId).sort((a, b) => a.seat - b.seat);
  const rosterOf = (pid: string) => room.creatures.filter((c) => c.ownerId === pid).sort((a, b) => a.round - b.round);
  const activeOf = (pid: string): Creature | undefined => room.creatures.find((c) => c.id === battle.active[pid]);

  const myActive = activeOf(meId);
  const myRoster = rosterOf(meId);
  const acted = sentTurn === battle.turn || !battle.waitingOn.includes(meId);
  const turnSecs = useSecondsLeft(battle.turnEndsAt);
  const canAct = !spectating && !acted && !playing && !send.busy && turnSecs > 0;
  const liveOpponents = opponents.filter((p) => !p.eliminated);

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
        const c = myRoster.filter((b) => b.hp > 0 && b.id !== myActive?.id)[n - 1];
        if (c) void act({ kind: 'switch', creatureId: c.id });
      } else {
        const o = liveOpponents[n - 1];
        if (o) void act({ kind: 'attack', targetPlayerId: o.userId });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Showdown shows the latest messages over the bottom of the field while a turn plays.
  const recent = playing ? log.filter((l) => l.tone !== 'turn').slice(-2) : [];
  const dmgFor = (id: string | undefined) => (fx?.kind === 'attack' && id && fx.targetId === id ? fx : null);

  const slot = (p: PlayerPublic, cls: string, mine: boolean) => {
    const c = activeOf(p.userId);
    const dmg = dmgFor(c?.id);
    const clickable = !mine && canAct && !p.eliminated;
    return (
      <div
        key={p.userId}
        className={`sd-slot ${cls}${clickable ? ' targetable' : ''}`}
        onClick={clickable ? () => act({ kind: 'attack', targetPlayerId: p.userId }) : undefined}
        title={clickable ? `Attack ${p.username}'s ${c?.name ?? ''}` : undefined}
      >
        {c && !p.eliminated && <StatusBar creature={c} mine={mine} />}
        <div className="sd-sprite-box">
          {c && !p.eliminated && <CreatureSprite key={c.id} creature={c} className="enter" />}
          {dmg && (
            <span key={dmg.seq} className={`sd-dmg${dmg.multiplier === 2 ? ' strong' : dmg.multiplier === 0.5 ? ' weak' : ''}`}>
              −{dmg.damage}
            </span>
          )}
        </div>
        <div className="sd-platform" />
      </div>
    );
  };

  const whatDo = spectating
    ? "You're out of creatures — spectating."
    : playing
      ? null
      : acted
        ? `Waiting for ${battle.waitingOn.length || 'the other'} player${battle.waitingOn.length === 1 ? '' : 's'}…`
        : turnSecs <= 0
          ? 'Time is up — attacking at random…'
          : null;

  return (
    <div className="sd-battle">
      <div className="sd-main">
        <div className="sd-field" ref={fieldRef}>
          <div className="sd-backdrop" aria-hidden />

          <div className="sd-trainers foe">
            {opponents.map((p) => (
              <div key={p.userId} className={`sd-trainer${p.eliminated ? ' out' : ''}`}>
                <span className="sd-trainer-name">{p.username}</span>
                <Pips roster={rosterOf(p.userId)} />
              </div>
            ))}
          </div>
          <div className="sd-trainers mine">
            <div className={`sd-trainer${spectating ? ' out' : ''}`}>
              <span className="sd-trainer-name">{me?.username ?? 'You'}</span>
              <Pips roster={myRoster} />
            </div>
          </div>

          <div className="sd-turn">Turn {battle.turn}</div>
          <div className="sd-clock">
            <Timer endsAt={battle.battleEndsAt} label="⏱" />
          </div>

          {opponents.map((p, i) => slot(p, `foe foe-${i}`, false))}
          {me && slot(me, 'me', true)}

          {recent.length > 0 && (
            <div className="sd-message" aria-hidden>
              {recent.map((l) => (
                <div key={l.id}>{l.text}</div>
              ))}
            </div>
          )}
        </div>

        <div className="sd-controls" aria-label="Battle controls">
          {whatDo || !myActive ? (
            <div className="sd-whatdo waiting">
              <span>{whatDo ?? ' '}</span>
            </div>
          ) : (
            <>
              <div className="sd-whatdo">
                {playing ? (
                  <span className="sd-playing">Turn {battle.turn} is playing out…</span>
                ) : (
                  <span>
                    What will <strong>{myActive.name}</strong> do?
                  </span>
                )}
                {!playing && <Timer endsAt={battle.turnEndsAt} label="Turn" />}
              </div>

              <div className="sd-menu">
                <h4>Attack</h4>
                <div className="sd-moves">
                  {liveOpponents.map((p, i) => {
                    const target = activeOf(p.userId);
                    if (!target) return null;
                    const mult = typeMultiplier(myActive.type, target.type);
                    return (
                      <button
                        key={p.userId}
                        type="button"
                        className={`sd-move ${target.type}`}
                        disabled={!canAct}
                        onClick={() => act({ kind: 'attack', targetPlayerId: p.userId })}
                      >
                        {platform.supportsShortcuts && <kbd>{i + 1}</kbd>}
                        <span className="sd-move-name">{target.name}</span>
                        <span className="sd-move-meta">
                          <span>
                            {TYPE_INFO[target.type].icon} {p.username}
                          </span>
                          <span className={`sd-eff x${String(mult).replace('.', '')}`}>{EFFECT[mult]}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sd-menu">
                <h4>Switch</h4>
                <div className="sd-switches">
                  {myRoster.map((c) => {
                    const isActive = c.id === myActive.id;
                    const benchIndex = myRoster.filter((b) => b.hp > 0 && b.id !== myActive.id).findIndex((b) => b.id === c.id);
                    const pct = (c.hp / c.maxHp) * 100;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className={`sd-switch${isActive ? ' active' : ''}${c.hp <= 0 ? ' fainted' : ''}`}
                        disabled={!canAct || isActive || c.hp <= 0}
                        onClick={() => act({ kind: 'switch', creatureId: c.id })}
                        title={isActive ? 'Already in battle' : c.hp <= 0 ? 'Fainted' : 'Switching uses up your attack this turn'}
                      >
                        <CreatureIcon imageUrl={c.imageUrl} name={c.name} />
                        <span className="sd-switch-name">{c.name}</span>
                        <span className="sd-switch-hp">
                          <span style={{ width: `${pct}%` }} className={pct > 50 ? 'high' : pct > 20 ? 'mid' : 'low'} />
                        </span>
                        {platform.supportsShortcuts && benchIndex >= 0 && <kbd>⇧{benchIndex + 1}</kbd>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          {send.error && <p className="sd-error">{send.error}</p>}
        </div>
      </div>

      <aside className="sd-side">
        <div className="sd-side-head">Battle log</div>
        <BattleLog />
      </aside>
    </div>
  );
}
