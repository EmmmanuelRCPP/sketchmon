// Socket.IO event names and payloads. Source of truth: docs/SPEC.md section 5.
// Owner: Role A. Do not change without a PR reviewed by the client side.

import type { BattleAction, BattleEvent, CreatureType, RolledStats, RoomState } from './types.js';

export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'IN_PROGRESS'
  | 'NOT_HOST'
  | 'NOT_ENOUGH_PLAYERS'
  | 'WRONG_PHASE'
  | 'INVALID_PAYLOAD'
  | 'ALREADY_SUBMITTED'
  | 'NOT_ROLLED'
  | 'IMAGE_TOO_LARGE'
  | 'INTERNAL';

export interface ErrorPayload {
  code: ErrorCode;
  message: string;
}

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: ErrorPayload };

/** Client -> server events. Every one uses an acknowledgement callback. */
export interface ClientToServerEvents {
  'room:create': (payload: Record<string, never>, ack: (res: Ack<{ code: string }>) => void) => void;
  'room:join': (payload: { code: string }, ack: (res: Ack) => void) => void;
  'room:leave': (payload: Record<string, never>, ack: (res: Ack) => void) => void;
  'game:start': (payload: Record<string, never>, ack: (res: Ack) => void) => void;
  'prompt:submit': (payload: { text: string }, ack: (res: Ack) => void) => void;
  'creature:roll': (payload: { round: number }, ack: (res: Ack<RolledStats>) => void) => void;
  'drawing:submit': (
    payload: { round: number; name: string; type: CreatureType; image: string },
    ack: (res: Ack) => void,
  ) => void;
  'battle:action': (payload: { turn: number; action: BattleAction }, ack: (res: Ack) => void) => void;
  'game:playAgain': (payload: Record<string, never>, ack: (res: Ack) => void) => void;
}

/** Server -> client events. */
export interface ServerToClientEvents {
  'room:state': (state: RoomState) => void;
  'battle:turn': (payload: { turn: number; events: BattleEvent[] }) => void;
  error: (payload: ErrorPayload) => void;
}

/** Data the server attaches to each socket after verifying the JWT. */
export interface SocketData {
  userId: string;
  username: string;
}
