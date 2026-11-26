// The one door from screens to the game server. Typed straight from the shared contract
// (packages/shared/src/events.ts), so the screens never change when the transport does.
//
// Today this points at a local, in-browser mock (lib/mock/mockServer.ts) with 3 bot players,
// so the UI can be built and played without the Node server or AWS.
// TODO (Role B): add lib/socket.ts with the same `emitAck` and switch the import below.

import type { ClientToServerEvents } from '@sketchmon/shared';
import { mockTransport } from './mock/mockServer';

export type EventName = keyof ClientToServerEvents;
export type PayloadOf<E extends EventName> = Parameters<ClientToServerEvents[E]>[0];
export type AckOf<E extends EventName> = Parameters<Parameters<ClientToServerEvents[E]>[1]>[0];

export interface GameTransport {
  emitAck<E extends EventName>(event: E, payload: PayloadOf<E>): Promise<AckOf<E>>;
}

export const game: GameTransport = mockTransport;

/** True while the app runs against the in-browser mock instead of a real server. */
export const usingMockServer = true;
