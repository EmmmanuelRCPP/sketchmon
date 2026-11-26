import { useState, type FormEvent } from 'react';
import { LIMITS, type RoomState } from '@sketchmon/shared';
import { PlayerSeats } from '../components/PlayerSeats';
import { Timer } from '../components/Timer';
import { useEmit } from '../lib/useEmit';

export function PromptScreen({ room }: { room: RoomState }) {
  const [text, setText] = useState('');
  const submit = useEmit();
  const done = room.players.find((p) => p.userId === room.me.userId)?.done ?? false;
  const trimmed = text.trim();

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submit.emit('prompt:submit', { text: trimmed });
  };

  return (
    <div className="stack">
      <div className="row spread">
        <h2 style={{ margin: 0 }}>Write a creature prompt</h2>
        <Timer endsAt={room.phaseEndsAt} />
      </div>

      {done ? (
        <section className="card center stack">
          <h3>Prompt sent!</h3>
          <p className="muted">Waiting for the others…</p>
        </section>
      ) : (
        <form className="card stack" onSubmit={onSubmit}>
          <p className="muted" style={{ margin: 0 }}>
            Someone else will have to draw it. Be creative!
          </p>
          <div className="field">
            <label htmlFor="prompt">Your prompt</label>
            <textarea
              id="prompt"
              className="input"
              placeholder="a toaster with wings"
              maxLength={LIMITS.promptMax}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (trimmed) e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <span className="muted small" style={{ textAlign: 'right' }}>
              {text.length}/{LIMITS.promptMax}
            </span>
          </div>
          {submit.error && <p className="error">{submit.error}</p>}
          <button className="btn block" disabled={trimmed.length < LIMITS.promptMin || submit.busy}>
            Submit prompt
          </button>
        </form>
      )}

      <PlayerSeats players={room.players} meId={room.me.userId} showDone />
    </div>
  );
}
