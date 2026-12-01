// Login state. Spec section 8: on web the token lives in sessionStorage (so 4 test tabs can be
// 4 users); on Android and Windows in localStorage.
//
// Until the REST API (Role D) ships /api/auth/login and /api/auth/register, login goes to the game
// server's dev-only POST /dev/token, which issues a real JWT for any valid username (the password is
// checked for length here and otherwise ignored). With VITE_USE_MOCK=true no server is needed.
// TODO (Role D): point `serverAuthRequest` at /api/auth/{login,register} on SERVER_URL.

import { LIMITS, type AuthResponse } from '@sketchmon/shared';
import { useStore } from '../store/useStore';
import { SOCKET_URL, USE_MOCK } from './config';
import { kind } from './platform';

const KEY = 'sketchmon:auth';
const storage = (): Storage => (kind === 'web' ? sessionStorage : localStorage);

export function loadSavedAuth() {
  try {
    const raw = storage().getItem(KEY);
    if (raw) useStore.setState({ auth: JSON.parse(raw) as AuthResponse });
  } catch {
    /* storage unavailable or corrupt: stay logged out */
  }
}

/** Returns an error message, or null when the input is valid. */
export function validateCredentials(username: string, password: string): string | null {
  if (username.length < LIMITS.usernameMin || username.length > LIMITS.usernameMax)
    return `Username must be ${LIMITS.usernameMin}–${LIMITS.usernameMax} characters.`;
  if (!LIMITS.usernamePattern.test(username)) return 'Username can only use letters, numbers and _.';
  if (password.length < LIMITS.passwordMin) return `Password must be at least ${LIMITS.passwordMin} characters.`;
  return null;
}

async function mockAuthRequest(username: string): Promise<AuthResponse> {
  await new Promise((r) => setTimeout(r, 250));
  return { token: `mock-${Date.now()}`, user: { userId: `u_${username.toLowerCase()}`, username } };
}

/** Dev login on the game server (needs ALLOW_DEV_LOGIN=1 there). */
async function serverAuthRequest(username: string): Promise<AuthResponse> {
  let res: Response;
  try {
    res = await fetch(`${SOCKET_URL}/dev/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    });
  } catch {
    throw new Error("Can't reach the game server. Is it running?");
  }
  const body = (await res.json().catch(() => null)) as (AuthResponse & { error?: string }) | null;
  if (res.status === 404) throw new Error('Dev login is off on the game server (set ALLOW_DEV_LOGIN=1).');
  if (!res.ok || !body?.token) throw new Error(body?.error || `Login failed (${res.status}).`);
  return { token: body.token, user: body.user };
}

export async function login(mode: 'login' | 'register', username: string, password: string): Promise<void> {
  const error = validateCredentials(username.trim(), password);
  if (error) throw new Error(error);
  void mode; // the real API will have two endpoints; dev login and the mock treat them the same
  const res = USE_MOCK ? await mockAuthRequest(username.trim()) : await serverAuthRequest(username.trim());
  try {
    storage().setItem(KEY, JSON.stringify(res));
  } catch {
    /* ignore: still logged in for this page load */
  }
  useStore.setState({ auth: res });
}

export function logout() {
  try {
    storage().removeItem(KEY);
  } catch {
    /* ignore */
  }
  useStore.setState({ auth: null, room: null });
}
