// Login state. Spec section 8: on web the token lives in sessionStorage (so 4 test tabs can be
// 4 users); on Android and Windows in localStorage.
//
// LOCAL MOCK: there is no server yet, so login/register accept any valid username + password and
// never store the password. TODO (Role D): replace `mockAuthRequest` with POST /auth/login and
// /auth/register from lib/api.ts.

import { LIMITS, type AuthResponse } from '@sketchmon/shared';
import { useStore } from '../store/useStore';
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

export async function login(mode: 'login' | 'register', username: string, password: string): Promise<void> {
  const error = validateCredentials(username.trim(), password);
  if (error) throw new Error(error);
  void mode; // the real API has two endpoints; the mock treats them the same
  const res = await mockAuthRequest(username.trim());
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
