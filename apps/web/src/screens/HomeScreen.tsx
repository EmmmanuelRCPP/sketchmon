import { useState, type FormEvent } from 'react';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@sketchmon/shared';
import { navigate } from '../lib/router';
import { Avatar } from '../components/Gartic';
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
    <main className="page medium stack">
      <div className="home-hero">
        {user && <Avatar player={{ username: user.username, seat: 0 }} size={84} />}
        <h1 className="on-bg" style={{ margin: 0 }}>
          Hi, {user?.username}!
        </h1>
        <p className="on-bg muted" style={{ margin: 0 }}>
          Ready to draw some monsters?
        </p>
      </div>

      <div className="home-panels">
        <section className="card">
          <h2 style={{ margin: 0 }}>Start a match</h2>
          <p className="muted" style={{ margin: 0 }}>
            Create a room and invite 3 friends with the code.
          </p>
          <div className="grow-space" />
          <button className="btn block big" onClick={onCreate} disabled={create.busy}>
            <span aria-hidden>▶</span> {create.busy ? 'Creating…' : 'Create room'}
          </button>
          {create.error && <p className="error">{create.error}</p>}
        </section>

        <form className="card" onSubmit={onJoin}>
          <h2 style={{ margin: 0 }}>Join a room</h2>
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
      </div>

      <button className="btn secondary block" onClick={() => navigate('/gallery')}>
        <span aria-hidden>🖼️</span> My gallery
      </button>
    </main>
  );
}
