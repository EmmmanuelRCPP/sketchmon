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
  tone: 'normal' | 'good' | 'bad' | 'info' | 'turn' | 'strong' | 'weak' | 'ko';
}

export interface AppState {
  auth: AuthResponse | null;
  /** What the screens render. During battle playback this lags behind `pendingRoom`. */
  room: RoomState | null;
  connection: Connection;
  battleLog: LogLine[];
  /** True while a battle:turn is being played back event by event. */
  playing: boolean;
  /** The event being animated right now (sprite lunge, hit flash, damage number). */
  fx: BattleFx | null;
}

export type BattleFx = BattleEvent & { seq: number };

export const useStore = create<AppState>({
  auth: null,
  room: null,
  connection: 'online',
  battleLog: [],
  playing: false,
  fx: null,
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
  const battleLog = state?.phase === 'battle' && prev?.phase !== 'battle' ? battleIntro(state) : useStore.getState().battleLog;
  useStore.setState({ room: state, battleLog });
}

/** Opening lines of the log, as in Showdown: who is battling and who each player sends out. */
function battleIntro(room: RoomState): LogLine[] {
  const names = room.players.map((p) => p.username);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names.join('');
  const lines: Omit<LogLine, 'id'>[] = [{ text: `Battle started between ${list}!`, tone: 'info' }];
  for (const p of room.players) {
    const c = room.creatures.find((x) => x.id === room.battle?.active[p.userId]);
    if (c) lines.push({ text: `${p.username} sent out ${c.name}!`, tone: 'normal' });
  }
  return lines.map((l) => ({ ...l, id: ++logId }));
}

/** Time each BattleEvent gets on screen (attack lunge, hit flash, HP drain). */
export const PLAYBACK_MS = 800;
/** Pause after the last event so the final HP and KO are readable before the next turn. */
export const PLAYBACK_TAIL_MS = 400;

/**
 * How long clients spend playing back a turn. The server must not start the next turn's
 * 30 s action timer (or let bots act) until this has passed, or the player never gets a move.
 */
export const playbackDuration = (eventCount: number) => eventCount * PLAYBACK_MS + PLAYBACK_TAIL_MS;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let fxSeq = 0;

/** `battle:turn`: play its events one by one (~600 ms each), then show the newest room:state. */
let turnsQueued = 0;

export function receiveBattleTurn(payload: { turn: number; events: BattleEvent[] }) {
  // Mark as playing right away, so a room:state sent just after this turn waits for playback.
  turnsQueued++;
  useStore.setState({ playing: true });
  queue = queue.then(async () => {
    pushLog({ text: `Turn ${payload.turn}`, tone: 'turn' });
    for (const event of payload.events) {
      useStore.setState({ fx: { ...event, seq: ++fxSeq } });
      applyEvent(event);
      await wait(PLAYBACK_MS);
    }
    useStore.setState({ fx: null });
    await wait(PLAYBACK_TAIL_MS);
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

  const ownerOf = (c: Creature | undefined, start = true) =>
    c ? (c.ownerId === me ? (start ? 'Your' : 'your') : `${player(c.ownerId)}'s`) : '';

  let next: RoomState = room;
  switch (event.kind) {
    case 'attack': {
      const a = creature(event.attackerId);
      const t = creature(event.targetId);
      const tone: LogLine['tone'] = t?.ownerId === me ? 'bad' : a?.ownerId === me ? 'good' : 'normal';
      pushLog({ text: `${ownerOf(a)} ${a?.name ?? '?'} attacked ${ownerOf(t, false)} ${t?.name ?? '?'}!`, tone: 'normal' });
      if (event.multiplier === 2) pushLog({ text: "It's super effective!", tone: 'strong' });
      if (event.multiplier === 0.5) pushLog({ text: "It's not very effective...", tone: 'weak' });
      pushLog({ text: `(${t?.name ?? '?'} lost ${event.damage} HP!)`, tone });
      if (event.ko) pushLog({ text: `${t?.name ?? '?'} fainted!`, tone: 'ko' });
      next = { ...room, creatures: patch(event.targetId, (c) => ({ ...c, hp: Math.max(0, c.hp - event.damage) })) };
      break;
    }
    case 'fizzle':
      pushLog({ text: `${creature(event.attackerId)?.name ?? '?'} attacked ${player(event.targetPlayerId)}... but there was no target!`, tone: 'normal' });
      break;
    case 'switch':
    case 'autoSend': {
      const toId = event.kind === 'switch' ? event.toId : event.creatureId;
      const to = creature(toId)?.name ?? '?';
      if (event.kind === 'switch') {
        const from = creature(event.fromId)?.name ?? '?';
        pushLog({ text: event.playerId === me ? `${from}, come back!` : `${player(event.playerId)} withdrew ${from}!`, tone: 'info' });
      }
      pushLog({ text: event.playerId === me ? `Go! ${to}!` : `${player(event.playerId)} sent out ${to}!`, tone: 'info' });
      if (room.battle) next = { ...room, battle: { ...room.battle, active: { ...room.battle.active, [event.playerId]: toId } } };
      break;
    }
    case 'eliminated':
      pushLog({ text: event.playerId === me ? 'You are out of creatures!' : `${player(event.playerId)} is out of creatures!`, tone: event.playerId === me ? 'bad' : 'info' });
      next = { ...room, players: room.players.map((p) => (p.userId === event.playerId ? { ...p, eliminated: true } : p)) };
      break;
  }
  if (next !== room) useStore.setState({ room: next });
}
