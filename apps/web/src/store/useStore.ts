// App state (spec section 8 "State"). Zero-dependency store with the same shape as a Zustand
// store: useStore(selector), useStore.getState(), useStore.setState(). Swapping to Zustand later
// is a one-line change to `create`.

import { useSyncExternalStore } from 'react';
import type { AuthResponse, BattleEvent, Creature, RoomState } from '@sketchmon/shared';

type Listener = () => void;
type SetState<T> = (partial: Partial<T> | ((s: T) => Partial<T>)) => void;

function create<T extends object>(initial: T) {
  let state = initial;
  const listeners = new Set<Listener>();
  const getState = () => state;
  const setState: SetState<T> = (partial) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  };
  const subscribe = (l: Listener) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  function useBoundStore<U>(selector: (s: T) => U): U {
    return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
  }
  return Object.assign(useBoundStore, { getState, setState, subscribe });
}

export type Connection = 'connecting' | 'online' | 'reconnecting' | 'offline';

export interface LogLine {
  id: number;
  text: string;
  tone: 'normal' | 'good' | 'bad' | 'info';
}

export interface AppState {
  auth: AuthResponse | null;
  /** What the screens render. During battle playback this lags behind `pendingRoom`. */
  room: RoomState | null;
  connection: Connection;
  battleLog: LogLine[];
  /** True while a battle:turn is being played back event by event. */
  playing: boolean;
}

export const useStore = create<AppState>({
  auth: null,
  room: null,
  connection: 'online',
  battleLog: [],
  playing: false,
});

// ---- Incoming server events -------------------------------------------------------------
// lib/socket.ts (and the local mock in lib/mock) call these two functions.

let pendingRoom: RoomState | null | undefined;
let queue: Promise<void> = Promise.resolve();
let logId = 0;

/** `room:state`: replace the room wholesale, unless a battle turn is still playing back. */
export function receiveRoomState(state: RoomState | null) {
  if (useStore.getState().playing) {
    pendingRoom = state;
    return;
  }
  const prev = useStore.getState().room;
  const battleLog = state?.phase === 'battle' && prev?.phase !== 'battle' ? [] : useStore.getState().battleLog;
  useStore.setState({ room: state, battleLog });
}

const PLAYBACK_MS = 600;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** `battle:turn`: play its events one by one (~600 ms each), then show the newest room:state. */
let turnsQueued = 0;

export function receiveBattleTurn(payload: { turn: number; events: BattleEvent[] }) {
  // Mark as playing right away, so a room:state sent just after this turn waits for playback.
  turnsQueued++;
  useStore.setState({ playing: true });
  queue = queue.then(async () => {
    pushLog({ text: `Turn ${payload.turn}`, tone: 'info' });
    for (const event of payload.events) {
      applyEvent(event);
      await wait(PLAYBACK_MS);
    }
    if (--turnsQueued > 0) return;
    useStore.setState({ playing: false });
    if (pendingRoom !== undefined) {
      const next = pendingRoom;
      pendingRoom = undefined;
      receiveRoomState(next);
    }
  });
}

function pushLog(line: Omit<LogLine, 'id'>) {
  useStore.setState((s) => ({ battleLog: [...s.battleLog, { ...line, id: ++logId }].slice(-200) }));
}

/** Update the displayed room for one event so HP bars move during playback. */
function applyEvent(event: BattleEvent) {
  const room = useStore.getState().room;
  if (!room) return;
  const me = room.me.userId;
  const creature = (id: string) => room.creatures.find((c) => c.id === id);
  const player = (id: string) => room.players.find((p) => p.userId === id)?.username ?? '???';
  const patch = (id: string, fn: (c: Creature) => Creature) =>
    room.creatures.map((c) => (c.id === id ? fn(c) : c));

  let next: RoomState = room;
  switch (event.kind) {
    case 'attack': {
      const a = creature(event.attackerId);
      const t = creature(event.targetId);
      const note = event.multiplier === 2 ? ' (super effective!)' : event.multiplier === 0.5 ? ' (not very effective)' : '';
      pushLog({
        text: `${a?.name ?? '?'} hits ${t?.name ?? '?'} for ${event.damage}${note}${event.ko ? ' — KO!' : ''}`,
        tone: t?.ownerId === me ? 'bad' : a?.ownerId === me ? 'good' : 'normal',
      });
      next = { ...room, creatures: patch(event.targetId, (c) => ({ ...c, hp: Math.max(0, c.hp - event.damage) })) };
      break;
    }
    case 'fizzle':
      pushLog({ text: `${creature(event.attackerId)?.name ?? '?'}'s attack on ${player(event.targetPlayerId)} fizzled`, tone: 'normal' });
      break;
    case 'switch':
    case 'autoSend': {
      const toId = event.kind === 'switch' ? event.toId : event.creatureId;
      pushLog({
        text: `${player(event.playerId)} ${event.kind === 'switch' ? 'switches to' : 'sends out'} ${creature(toId)?.name ?? '?'}`,
        tone: 'info',
      });
      if (room.battle) next = { ...room, battle: { ...room.battle, active: { ...room.battle.active, [event.playerId]: toId } } };
      break;
    }
    case 'eliminated':
      pushLog({ text: `${player(event.playerId)} is out of creatures!`, tone: event.playerId === me ? 'bad' : 'info' });
      next = { ...room, players: room.players.map((p) => (p.userId === event.playerId ? { ...p, eliminated: true } : p)) };
      break;
  }
  if (next !== room) useStore.setState({ room: next });
}
