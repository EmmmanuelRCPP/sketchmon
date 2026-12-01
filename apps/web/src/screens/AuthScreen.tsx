import { useState, type FormEvent } from 'react';
import { LIMITS } from '@sketchmon/shared';
import { login } from '../lib/auth';
import { navigate } from '../lib/router';

const AFTER_LOGIN_KEY = 'sketchmon:afterLogin';

/** Remember where to go after logging in (used by #/join/CODE links). */
export function rememberAfterLogin(path: string) {
  sessionStorage.setItem(AFTER_LOGIN_KEY, path);
}

export function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(mode, username, password);
      const next = sessionStorage.getItem(AFTER_LOGIN_KEY) || '/';
      sessionStorage.removeItem(AFTER_LOGIN_KEY);
      navigate(next, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page narrow">
      <div className="center stack" style={{ margin: '28px 0 24px', alignItems: 'center' }}>
        <div className="logo">
          Sketch<span>mon</span>
        </div>
        <h1 className="on-bg" style={{ margin: '12px 0 0' }}>
          Draw it. Battle it.
        </h1>
        <p className="on-bg muted" style={{ margin: 0 }}>
          Sketch creatures from your friends' prompts, then send them into battle.
        </p>
      </div>
      <form className="card stack" onSubmit={submit} noValidate>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')}>
            Log in
          </button>
          <button type="button" role="tab" aria-selected={mode === 'register'} onClick={() => setMode('register')}>
            Create account
          </button>
        </div>
        <div className="field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            className="input"
            autoComplete="username"
            value={username}
            maxLength={LIMITS.usernameMax}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="input"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === 'register' && <span className="muted small">At least {LIMITS.passwordMin} characters.</span>}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn block big" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
        </button>
      </form>
    </main>
  );
}
