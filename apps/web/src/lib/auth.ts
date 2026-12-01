// Login state. Spec section 8: on web the token lives in sessionStorage (so 4 test tabs can be
// 4 users); on Android and Windows in localStorage.
//
// Accounts live behind the REST API: POST /api/auth/register and /api/auth/login on SERVER_URL
// return { token, user }; the same JWT then opens the game server's socket. With
// VITE_USE_MOCK=true no server is needed.

import { LIMITS, type AuthResponse } from '@sketchmon/shared';
import { useStore } from '../store/useStore';
import { USE_MOCK } from './config';
import { ApiError, apiRequest } from './http';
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

/** At startup: a saved token the server no longer accepts (expired, other secret) logs out.
 *  Being offline keeps the saved login. */
export async function checkSavedAuth(): Promise<void> {
  const auth = useStore.getState().auth;
  if (USE_MOCK || !auth) return;
  try {
    await apiRequest('GET', '/api/me', { token: auth.token });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) logout();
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

export async function login(mode: 'login' | 'register', username: string, password: string): Promise<void> {
  const name = username.trim();
  const error = validateCredentials(name, password);
  if (error) throw new Error(error);
  const res = USE_MOCK
    ? await mockAuthRequest(name)
    : await apiRequest<AuthResponse>('POST', `/api/auth/${mode}`, { body: { username: name, password } });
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
