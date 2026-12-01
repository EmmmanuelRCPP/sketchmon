// Build-time settings (VITE_* values are baked in when the app is built, spec section 10).

const env = import.meta.env;
const flag = (v: unknown) => ['1', 'true', 'yes', 'on'].includes(String(v ?? '').trim().toLowerCase());
const trimSlash = (url: string) => url.replace(/\/+$/, '');

/** REST API (accounts, gallery): SocketGameServerBackend's db/ service. */
export const SERVER_URL: string = trimSlash(env.VITE_SERVER_URL || 'http://localhost:3000');

/** Socket.IO game server: SocketGameServerBackend's `python -m server`. A separate service. */
export const SOCKET_URL: string = trimSlash(env.VITE_SOCKET_URL || 'http://localhost:5000');

/** true = play against the in-browser mock with 3 bots (no server needed). */
export const USE_MOCK: boolean = flag(env.VITE_USE_MOCK);
