// The real game transport: one Socket.IO connection to the game server (spec sections 5 and 8).
// Same `emitAck` as the mock, so screens don't care which one is in use.
//
// - Connects whenever there is a logged-in token, and closes on logout.
// - `room:state` / `battle:turn` go straight into the store.
// - On reconnect it re-emits `room:join` for the current room, which makes the server re-send state.
// - A refused token (UNAUTHORIZED) logs the user out.

import { io, type Socket } from 'socket.io-client';
import type { BattleEvent, ErrorPayload, RoomState } from '@sketchmon/shared';
import { receiveBattleTurn, receiveRoomState, useStore } from '../store/useStore';
import { logout } from './auth';
import { SOCKET_URL } from './config';
import type { AckOf, EventName, GameTransport, PayloadOf } from './game';

const ACK_TIMEOUT_MS = 8000;

let socket: Socket | null = null;
let socketToken: string | null = null;

const failure = (code: ErrorPayload['code'], message: string) => ({ ok: false as const, error: { code, message } });

function open(token: string) {
  close();
  socketToken = token;
  useStore.setState({ connection: 'connecting' });

  const s = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionDelayMax: 3000,
  });
  socket = s;

  s.on('connect', () => {
    useStore.setState({ connection: 'online' });
    // Back after a drop: ask for our room again so the server re-attaches us and re-sends state.
    const code = useStore.getState().room?.code;
    if (code) void s.timeout(ACK_TIMEOUT_MS).emitWithAck('room:join', { code }).catch(() => undefined);
  });

  s.on('disconnect', (reason) => {
    // 'io server disconnect' = the server dropped us (e.g. the same account connected elsewhere);
    // socket.io does not retry those. Everything else retries on its own.
    useStore.setState({ connection: reason === 'io server disconnect' ? 'offline' : 'reconnecting' });
  });

  s.io.on('reconnect_attempt', () => useStore.setState({ connection: 'reconnecting' }));

  s.on('connect_error', (err: Error & { data?: { code?: string } }) => {
    if (err.message === 'UNAUTHORIZED' || err.data?.code === 'UNAUTHORIZED') {
      // Expired or foreign token: back to the login screen (App redirects when auth is null).
      close();
      logout();
      return;
    }
    useStore.setState({ connection: s.active ? 'reconnecting' : 'offline' });
  });

  s.on('room:state', (state: RoomState) => receiveRoomState(state));
  s.on('battle:turn', (payload: { turn: number; events: BattleEvent[] }) => receiveBattleTurn(payload));
  s.on('error', (payload: ErrorPayload) => console.warn('[server]', payload.code, payload.message));
}

function close() {
  if (socket) {
    socket.removeAllListeners();
    socket.io.removeAllListeners();
    socket.disconnect();
  }
  socket = null;
  socketToken = null;
}

/** Keeps the socket in step with the login: connect on login, reconnect on a new token, close on logout. */
export function startSocket() {
  const sync = () => {
    const token = useStore.getState().auth?.token ?? null;
    if (token === socketToken) return;
    if (token) open(token);
    else {
      close();
      useStore.setState({ connection: 'offline' });
    }
  };
  sync();
  useStore.subscribe(sync);
}

export const socketTransport: GameTransport = {
  async emitAck<E extends EventName>(event: E, payload: PayloadOf<E>): Promise<AckOf<E>> {
    if (!socket) return failure('UNAUTHORIZED', 'Log in first.') as AckOf<E>;
    let res: AckOf<E>;
    try {
      res = (await socket.timeout(ACK_TIMEOUT_MS).emitWithAck(event, payload)) as AckOf<E>;
    } catch {
      return failure('INTERNAL', "The game server didn't answer. Check your connection and try again.") as AckOf<E>;
    }
    // The server stops sending state to someone who left, so clear the room here.
    if (event === 'room:leave' && res.ok) receiveRoomState(null);
    return res;
  },
};
