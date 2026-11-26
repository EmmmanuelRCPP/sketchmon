import { useState, type FormEvent } from 'react';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@sketchmon/shared';
import { navigate } from '../lib/router';
import { useEmit } from '../lib/useEmit';
import { useStore } from '../store/useStore';

export function HomeScreen() {
  const user = useStore((s) => s.auth?.user);
  const [code, setCode] = useState('');
  const create = useEmit();
  const join = useEmit();

  const onCreate = async () => {
    const res = await create.emit('room:create', {});
    if (res) navigate(`/room/${res.code}`);
  };

  const onJoin = async (e: FormEvent) => {
    e.preventDefault();
    const c = code.toUpperCase();
    if (await join.emit('room:join', { code: c })) navigate(`/room/${c}`);
  };

  const cleanCode = (v: string) =>
    v
      .toUpperCase()
      .split('')
      .filter((ch) => ROOM_CODE_ALPHABET.includes(ch))
      .join('')
      .slice(0, ROOM_CODE_LENGTH);

  return (
    <main className="page narrow stack">
      <h1>Hi, {user?.username}!</h1>
      <section className="card stack">
        <h2>Start a match</h2>
        <p className="muted">Create a room and invite 3 friends with the code.</p>
        <button className="btn block" onClick={onCreate} disabled={create.busy}>
          {create.busy ? 'Creating…' : 'Create room'}
        </button>
        {create.error && <p className="error">{create.error}</p>}
      </section>

      <form className="card stack" onSubmit={onJoin}>
        <h2>Join a room</h2>
        <div className="field">
          <label htmlFor="code">Room code</label>
          <input
            id="code"
            className="input code"
            placeholder="ABCD"
            autoComplete="off"
            autoCapitalize="characters"
            value={code}
            onChange={(e) => setCode(cleanCode(e.target.value))}
          />
        </div>
        {join.error && <p className="error">{join.error}</p>}
        <button className="btn secondary block" disabled={code.length !== ROOM_CODE_LENGTH || join.busy}>
          Join
        </button>
      </form>

      <button className="btn secondary block" onClick={() => navigate('/gallery')}>
        My gallery
      </button>
    </main>
  );
}
