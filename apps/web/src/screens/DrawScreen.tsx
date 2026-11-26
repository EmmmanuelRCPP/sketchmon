import { useEffect, useRef, useState } from 'react';
import { DRAW_ROUNDS, LIMITS, type CreatureType, type RolledStats, type RoomState } from '@sketchmon/shared';
import { DiceRoll } from '../components/DiceRoll';
import { DrawingCanvas, type DrawingCanvasHandle } from '../components/DrawingCanvas';
import { PlayerSeats } from '../components/PlayerSeats';
import { Timer, useSecondsLeft } from '../components/Timer';
import { TYPE_INFO } from '../components/TypeBadge';
import { useEmit } from '../lib/useEmit';
import { game } from '../lib/game';

const TYPES: CreatureType[] = ['rock', 'paper', 'scissors'];
/** Auto-submit this many seconds before the round ends, so the server gets our canvas. */
const AUTO_SUBMIT_AT = 1.5;

/** One draw round. RoomScreen remounts this per round (key = round), which resets local state. */
export function DrawScreen({ room }: { room: RoomState }) {
  const assignment = room.me.assignment;
  const round = room.round;
  const done = room.players.find((p) => p.userId === room.me.userId)?.done ?? false;

  const canvas = useRef<DrawingCanvasHandle>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<CreatureType | null>(null);
  const [rolledLocal, setRolledLocal] = useState<RolledStats>();
  const rolled = assignment?.rolled ?? rolledLocal;
  const roll = useEmit();
  const submit = useEmit();
  const autoSent = useRef(false);

  const onRoll = async () => {
    const res = await roll.emit('creature:roll', { round });
    if (res) setRolledLocal({ hp: res.hp, str: res.str, spd: res.spd });
  };

  const send = async (finalName: string, finalType: CreatureType) => {
    const image = (await canvas.current?.exportImage()) ?? '';
    await submit.emit('drawing:submit', { round, name: finalName, type: finalType, image });
  };

  // Time almost up: send what we have (spec: canvas as-is, "Unnamed #n", random type, auto-roll).
  const secsLeft = useSecondsLeft(room.phaseEndsAt);
  useEffect(() => {
    if (done || autoSent.current || secsLeft > AUTO_SUBMIT_AT) return;
    autoSent.current = true;
    void (async () => {
      if (!rolled) await game.emitAck('creature:roll', { round });
      await send(name.trim() || `Unnamed #${round}`, type ?? TYPES[Math.floor(Math.random() * 3)]!);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secsLeft, done]);

  if (done) {
    return (
      <div className="stack">
        <div className="row spread">
          <h2 style={{ margin: 0 }}>
            Round {round}/{DRAW_ROUNDS} submitted
          </h2>
          <Timer endsAt={room.phaseEndsAt} />
        </div>
        <section className="card center">
          <p className="muted" style={{ margin: 0 }}>
            Nice! Waiting for the others to finish…
          </p>
        </section>
        <PlayerSeats players={room.players} meId={room.me.userId} showDone />
      </div>
    );
  }

  const canSubmit = !!rolled && !!type && name.trim().length >= LIMITS.nameMin && !submit.busy;

  return (
    <div className="stack">
      <div className="banner row spread">
        <div>
          <div className="label">
            Round {round}/{DRAW_ROUNDS} · Draw this
          </div>
          <div className="prompt">“{assignment?.prompt ?? '…'}”</div>
        </div>
        <Timer endsAt={room.phaseEndsAt} />
      </div>

      <div className="draw-layout">
        <DrawingCanvas ref={canvas} disabled={submit.busy} />

        <aside className="card stack">
          <div className="field">
            <label htmlFor="cname">Name</label>
            <input
              id="cname"
              className="input"
              placeholder="Sir Toastington"
              maxLength={LIMITS.nameMax}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Type</label>
            <div className="type-picker">
              {TYPES.map((t) => (
                <button key={t} type="button" className={t} aria-pressed={type === t} onClick={() => setType(t)}>
                  <span className="icon" aria-hidden>
                    {TYPE_INFO[t].icon}
                  </span>
                  {TYPE_INFO[t].label}
                </button>
              ))}
            </div>
            <span className="muted small">Rock beats Scissors, Scissors beats Paper, Paper beats Rock.</span>
          </div>

          <div className="field">
            <label>Stats</label>
            <DiceRoll stats={rolled} />
            {!rolled && (
              <button type="button" className="btn secondary block" onClick={onRoll} disabled={roll.busy}>
                🎲 Roll stats
              </button>
            )}
            {roll.error && <p className="error">{roll.error}</p>}
          </div>

          {submit.error && <p className="error">{submit.error}</p>}
          <button className="btn block" disabled={!canSubmit} onClick={() => type && send(name.trim(), type)}>
            Submit creature
          </button>
          {!canSubmit && !submit.busy && (
            <span className="muted small center">
              {!name.trim() ? 'Name it, ' : ''}
              {!type ? 'pick a type, ' : ''}
              {!rolled ? 'roll stats, ' : ''}then submit.
            </span>
          )}
        </aside>
      </div>
    </div>
  );
}
