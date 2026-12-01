// Draw round, laid out like Gartic Phone's draw step: "time to draw" banner with the prompt and
// the clock on top, tools + canvas in the middle, DONE at the bottom right. Sketchmon's extra
// steps (name, type, dice roll) sit in a side panel next to the canvas.

import { useEffect, useRef, useState } from 'react';
import { DRAW_ROUNDS, LIMITS, type CreatureType, type RolledStats, type RoomState } from '@sketchmon/shared';
import { DiceRoll } from '../components/DiceRoll';
import { DrawingCanvas, type DrawingCanvasHandle } from '../components/DrawingCanvas';
import { DoneStrip, RingTimer, StepChip } from '../components/Gartic';
import { useSecondsLeft } from '../components/Timer';
import { TYPE_INFO } from '../components/TypeBadge';
import { useEmit } from '../lib/useEmit';
import { game } from '../lib/game';
import { platform } from '../lib/platform';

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

  // Windows shortcut (spec section 9): Enter submits once the creature is ready.
  const submitRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!platform.supportsShortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.repeat) return;
      if ((e.target as HTMLElement | null)?.tagName === 'BUTTON') return; // let buttons handle their own Enter
      e.preventDefault();
      submitRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const doneCount = room.players.filter((p) => p.done).length;
  const head = (
    <header className="gp-stage-head">
      <div className="gp-chips">
        <StepChip step={1 + round} total={1 + DRAW_ROUNDS} />
        <span className="gp-chip-soft">
          {doneCount}/{room.players.length} done
        </span>
      </div>
      <div className="gp-draw-banner">
        <span className="gp-draw-kicker">{done ? 'Nice drawing!' : "Hey, it's time to draw!"}</span>
        <span className="gp-draw-prompt">{assignment?.prompt ?? '…'}</span>
      </div>
      <RingTimer endsAt={room.phaseEndsAt} />
    </header>
  );

  if (done) {
    return (
      <section className="gp-panel gp-stage">
        {head}
        <div className="gp-hero" aria-hidden>
          <span>🎨</span>
        </div>
        <h1 className="gp-title">
          Round {round}/{DRAW_ROUNDS} submitted
        </h1>
        <p className="gp-waiting">Waiting for the other players to finish…</p>
        <DoneStrip players={room.players} meId={room.me.userId} />
      </section>
    );
  }

  const canSubmit = !!rolled && !!type && name.trim().length >= LIMITS.nameMin && !submit.busy;
  const submitNow = () => {
    if (canSubmit && type) void send(name.trim(), type);
  };
  submitRef.current = submitNow;
  const missing = [!name.trim() && 'name it', !type && 'pick a type', !rolled && 'roll stats'].filter(Boolean).join(', ');

  return (
    <section className="gp-panel gp-stage wide">
      {head}

      <div className="gp-draw-body">
        <DrawingCanvas ref={canvas} disabled={submit.busy} />

        <aside className="gp-side-panel">
          <div className="gp-field">
            <label htmlFor="cname">Name</label>
            <input
              id="cname"
              className="gp-input small"
              placeholder="Sir Toastington"
              maxLength={LIMITS.nameMax}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="gp-field">
            <label>Type</label>
            <div className="gp-types">
              {TYPES.map((t) => (
                <button key={t} type="button" className={`gp-type ${t}`} aria-pressed={type === t} onClick={() => setType(t)}>
                  <span className="icon" aria-hidden>
                    {TYPE_INFO[t].icon}
                  </span>
                  {TYPE_INFO[t].label}
                </button>
              ))}
            </div>
            <span className="gp-hint">Rock beats Scissors, Scissors beats Paper, Paper beats Rock.</span>
          </div>

          <div className="gp-field">
            <label>Stats</label>
            <DiceRoll stats={rolled} />
            {!rolled && (
              <button type="button" className="gp-btn block" onClick={onRoll} disabled={roll.busy}>
                <span aria-hidden>🎲</span> Roll stats
              </button>
            )}
            {roll.error && <p className="gp-error">{roll.error}</p>}
          </div>
        </aside>
      </div>

      <footer className="gp-stage-foot">
        <span className="gp-hint">{canSubmit ? 'Looking good! Press Done to send it.' : missing ? `To finish: ${missing}.` : ''}</span>
        {submit.error && <p className="gp-error">{submit.error}</p>}
        <button className="gp-btn primary" disabled={!canSubmit} onClick={submitNow}>
          <span aria-hidden>✔</span> Done
          {platform.supportsShortcuts && <kbd>Enter</kbd>}
        </button>
      </footer>
    </section>
  );
}
