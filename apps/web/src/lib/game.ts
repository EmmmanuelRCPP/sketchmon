// The one door from screens to the game server. Typed straight from the shared contract
// (packages/shared/src/events.ts), so the screens never change when the transport does.
//
// VITE_USE_MOCK=true  -> local, in-browser mock (lib/mock/mockServer.ts) with 3 bot players, so the
//                        UI can be built and played without the game server.
// otherwise           -> the real Socket.IO game server at VITE_SOCKET_URL (lib/socket.ts).

import type { ClientToServerEvents } from '@sketchmon/shared';
import { USE_MOCK } from './config';
import { mockTransport } from './mock/mockServer';
import { socketTransport, startSocket } from './socket';

export type EventName = keyof ClientToServerEvents;
export type PayloadOf<E extends EventName> = Parameters<ClientToServerEvents[E]>[0];
export type AckOf<E extends EventName> = Parameters<Parameters<ClientToServerEvents[E]>[1]>[0];

export interface GameTransport {
  emitAck<E extends EventName>(event: E, payload: PayloadOf<E>): Promise<AckOf<E>>;
}

/** True while the app runs against the in-browser mock instead of a real server. */
export const usingMockServer = USE_MOCK;

export const game: GameTransport = USE_MOCK ? mockTransport : socketTransport;

/** Call once at startup, after the saved login is loaded. */
export function startGameConnection() {
  if (!USE_MOCK) startSocket();
}
