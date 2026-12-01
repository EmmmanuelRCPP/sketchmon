// Prompt phase, laid out like Gartic Phone's "write" step: step counter and clock on top,
// a big heading, one wide input with a DONE button, and who's done along the bottom.

import { useState, type FormEvent } from 'react';
import { DRAW_ROUNDS, LIMITS, type RoomState } from '@sketchmon/shared';
import { DoneStrip, RingTimer, StepChip } from '../components/Gartic';
import { useEmit } from '../lib/useEmit';

export function PromptScreen({ room }: { room: RoomState }) {
  const [text, setText] = useState('');
  const submit = useEmit();
  const done = room.players.find((p) => p.userId === room.me.userId)?.done ?? false;
  const trimmed = text.trim();

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (trimmed.length < LIMITS.promptMin || done) return;
    await submit.emit('prompt:submit', { text: trimmed });
  };

  return (
    <section className="gp-panel gp-stage">
      <header className="gp-stage-head">
        <StepChip step={1} total={1 + DRAW_ROUNDS} />
        <RingTimer endsAt={room.phaseEndsAt} />
      </header>

      <div className="gp-hero" aria-hidden>
        <span>✍️</span>
      </div>
      <h1 className="gp-title">Write a creature prompt</h1>
      <p className="gp-sub">Someone else will have to draw it. Make it weird!</p>

      <form className="gp-write" onSubmit={onSubmit}>
        <div className="gp-input-wrap">
          <input
            className="gp-input"
            placeholder="a toaster with wings"
            maxLength={LIMITS.promptMax}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={done}
            aria-label="Your prompt"
            autoFocus
          />
          <span className="gp-count">
            {text.length}/{LIMITS.promptMax}
          </span>
        </div>
        <button className="gp-btn primary" disabled={done || trimmed.length < LIMITS.promptMin || submit.busy}>
          <span aria-hidden>✔</span> {done ? 'Sent' : 'Done'}
        </button>
      </form>
      {submit.error && <p className="gp-error">{submit.error}</p>}
      {done && <p className="gp-waiting">Waiting for the other players…</p>}

      <DoneStrip players={room.players} meId={room.me.userId} />
    </section>
  );
}
