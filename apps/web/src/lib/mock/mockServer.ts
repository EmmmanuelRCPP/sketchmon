// LOCAL MOCK of the game server, for building the UI without Node, Socket.IO or AWS.
// It follows docs/SPEC.md section 2 and the event contract in packages/shared/src/events.ts:
// you + 3 bots, the real timers, the real draw rotation and the shared battle resolver.
//
// Add ?speed=10 before the # in the URL (e.g. http://localhost:5173/?speed=10#/) to make every
// timer 10x shorter while testing. Delete this folder once lib/socket.ts talks to the real server.

import {
  DRAW_ROUNDS,
  FALLBACK_PROMPTS,
  LIMITS,
  PLAYERS_PER_MATCH,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  STATS,
  TIMERS_MS,
  promptSeatFor,
  resolveTurn,
  timerWinners,
  typeMultiplier,
  type BattleAction,
  type BattleEvent,
  type BattleSnapshot,
  type Creature,
  type CreatureType,
  type EndedBy,
  type ErrorCode,
  type PlayerPublic,
  type RolledStats,
  type RoomState,
} from '@sketchmon/shared';
import { useStore, playbackDuration, receiveBattleTurn, receiveRoomState } from '../../store/useStore';
import { mockSaveMatch } from '../api';
import type { AckOf, EventName, GameTransport, PayloadOf } from '../game';
import { blankDrawing, botDoodle } from './doodle';

const SPEED = Math.max(1, Number(new URLSearchParams(window.location.search).get('speed')) || 1);
const ms = (n: number) => n / SPEED;
/** ?speed shortens the battle turn too, but never below this, so a human can still pick a move. */
const MIN_TURN_MS = 10_000;
const turnMs = () => Math.max(MIN_TURN_MS, ms(TIMERS_MS.battleTurn));

const TYPES: CreatureType[] = ['rock', 'paper', 'scissors'];
const BOT_NAMES = ['Pip', 'Mox', 'Zee', 'Lulu', 'Bramble', 'Nib'];
const BOT_CREATURE_WORDS = ['Grub', 'Fang', 'Blip', 'Snoot', 'Wob', 'Tusk', 'Puff', 'Zap'];
const BOT_PROMPTS = [
  'a dragon made of socks',
  'a sleepy thundercloud',
  'a lamp that wants to be a wolf',
  'a crab knight',
  'a jelly bean wizard',
  'a pineapple with a mustache',
];

const rand = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]!;
const die = (sides: number) => 1 + Math.floor(Math.random() * sides);
const rollStats = (): RolledStats => ({ hp: STATS.hpBase + die(STATS.hpDie), str: die(STATS.strDie), spd: die(STATS.spdDie) });

interface MockPlayer extends PlayerPublic {
  bot: boolean;
}

interface MockRoom {
  code: string;
  phase: RoomState['phase'];
  round: RoomState['round'];
  phaseEndsAt: number | null;
  players: MockPlayer[];
  prompts: Record<string, string>; // authorId -> prompt
  rolled: Record<string, RolledStats>; // this round, by drawer
  creatures: Creature[];
  battle?: {
    snapshot: BattleSnapshot;
    turn: number;
    turnEndsAt: number;
    battleEndsAt: number;
    actions: Record<string, BattleAction>;
    lastTurnEvents: BattleEvent[];
    /** Set once a knockout win is decided, while the last turn plays back. */
    over?: boolean;
  };
  results?: { winnerIds: string[]; endedBy: EndedBy };
}

let room: MockRoom | null = null;
let timers: ReturnType<typeof setTimeout>[] = [];

const later = (fn: () => void, delay: number) => {
  timers.push(setTimeout(fn, delay));
};
const clearTimers = () => {
  timers.forEach(clearTimeout);
  timers = [];
};

function me() {
  const auth = useStore.getState().auth;
  if (!auth) throw new Error('not logged in');
  return auth.user;
}

class MockError extends Error {
  constructor(public code: ErrorCode, message: string) {
    super(message);
  }
}
const fail = (code: ErrorCode, message: string): never => {
  throw new MockError(code, message);
};

// ---- View: what the server would send this player as room:state --------------------------

function view(): RoomState | null {
  if (!room) return null;
  const myId = me().userId;
  const mine = room.players.find((p) => p.userId === myId);
  let assignment: RoomState['me']['assignment'];
  if (room.phase === 'draw' && mine) {
    const author = room.players.find((p) => p.seat === promptSeatFor(mine.seat, room!.round));
    assignment = { round: room.round, prompt: room.prompts[author?.userId ?? ''] ?? '', rolled: room.rolled[myId] };
  }
  const showCreatures = room.phase === 'battle' || room.phase === 'results';
  const b = room.battle;
  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    phaseEndsAt: room.phaseEndsAt,
    players: room.players.map(({ bot: _bot, ...p }) => ({ ...p })),
    me: { userId: myId, assignment },
    creatures: showCreatures ? room.creatures.map((c) => ({ ...c })) : [],
    battle: b && {
      turn: b.turn,
      turnEndsAt: b.turnEndsAt,
      battleEndsAt: b.battleEndsAt,
      active: { ...b.snapshot.active },
      waitingOn: b.snapshot.alivePlayers.filter((p) => !b.actions[p]),
      lastTurnEvents: b.lastTurnEvents,
    },
    results: room.results,
  };
}

const broadcast = () => receiveRoomState(view());

// ---- Lobby --------------------------------------------------------------------------------

function newCode() {
  let s = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) s += rand(ROOM_CODE_ALPHABET.split(''));
  return s;
}

function makeBot(seat: number, taken: string[]): MockPlayer {
  const name = BOT_NAMES.find((n) => !taken.includes(n)) ?? `Bot${seat}`;
  return { userId: `bot_${name.toLowerCase()}`, username: name, seat: seat as 0 | 1 | 2 | 3, isHost: false, connected: true, eliminated: false, done: false, bot: true };
}

function freshRoom(code: string, meFirst: boolean): MockRoom {
  const u = me();
  const human: MockPlayer = { userId: u.userId, username: u.username, seat: 0, isHost: true, connected: true, eliminated: false, done: false, bot: false };
  const r: MockRoom = { code, phase: 'lobby', round: 0, phaseEndsAt: null, players: [], prompts: {}, rolled: {}, creatures: [] };
  if (meFirst) {
    r.players.push(human);
  } else {
    // Joining "someone else's" room: a bot is host in seat 0, the others fill in, you sit last.
    for (let s = 0; s < PLAYERS_PER_MATCH - 1; s++) r.players.push(makeBot(s, r.players.map((p) => p.username)));
    r.players[0]!.isHost = true;
    r.players.push({ ...human, seat: 3, isHost: false });
  }
  return r;
}

function botsTrickleIn() {
  const add = () => {
    if (!room || room.phase !== 'lobby' || room.players.length >= PLAYERS_PER_MATCH) return;
    const seat = [0, 1, 2, 3].find((s) => !room!.players.some((p) => p.seat === s))!;
    room.players.push(makeBot(seat, room.players.map((p) => p.username)));
    room.players.sort((a, b) => a.seat - b.seat);
    broadcast();
    later(add, ms(700));
  };
  later(add, ms(700));
}

// ---- Prompt and draw phases -----------------------------------------------------------------

function resetDone() {
  room!.players.forEach((p) => (p.done = false));
}

function startPrompt() {
  const r = room!;
  clearTimers();
  Object.assign(r, { phase: 'prompt', round: 0, prompts: {}, rolled: {}, creatures: [], battle: undefined, results: undefined });
  r.players.forEach((p) => (p.eliminated = false));
  resetDone();
  r.phaseEndsAt = Date.now() + ms(TIMERS_MS.prompt);
  later(endPrompt, ms(TIMERS_MS.prompt));
  for (const bot of r.players.filter((p) => p.bot)) {
    later(() => {
      if (room?.phase !== 'prompt' || bot.done) return;
      submitPrompt(bot.userId, rand(BOT_PROMPTS));
    }, ms(1500 + Math.random() * 4000));
  }
  broadcast();
}

function submitPrompt(userId: string, text: string) {
  const r = room!;
  r.prompts[userId] = text;
  r.players.find((p) => p.userId === userId)!.done = true;
  if (r.players.every((p) => p.done)) endPrompt();
  else broadcast();
}

function endPrompt() {
  const r = room;
  if (!r || r.phase !== 'prompt') return;
  for (const p of r.players) r.prompts[p.userId] ??= rand(FALLBACK_PROMPTS);
  startDraw(1);
}

function startDraw(round: 1 | 2 | 3) {
  const r = room!;
  clearTimers();
  r.phase = 'draw';
  r.round = round;
  r.rolled = {};
  resetDone();
  r.phaseEndsAt = Date.now() + ms(TIMERS_MS.drawRound);
  later(endDrawRound, ms(TIMERS_MS.drawRound));
  for (const bot of r.players.filter((p) => p.bot)) {
    later(() => {
      if (room?.phase !== 'draw' || room.round !== round || bot.done) return;
      const type = rand(TYPES);
      r.rolled[bot.userId] = rollStats();
      addCreature(bot.userId, `${rand(BOT_CREATURE_WORDS)}${rand(BOT_CREATURE_WORDS).toLowerCase()}`, type, botDoodle(type));
    }, ms(4000 + Math.random() * 8000));
  }
  broadcast();
}

function addCreature(drawerId: string, name: string, type: CreatureType, image: string, checkEnd = true) {
  const r = room!;
  const drawer = r.players.find((p) => p.userId === drawerId)!;
  const author = r.players.find((p) => p.seat === promptSeatFor(drawer.seat, r.round))!;
  const stats = r.rolled[drawerId] ?? rollStats();
  r.creatures.push({
    id: crypto.randomUUID(),
    ownerId: drawerId,
    promptAuthorId: author.userId,
    prompt: r.prompts[author.userId] ?? '',
    round: r.round as 1 | 2 | 3,
    name,
    type,
    maxHp: stats.hp,
    hp: stats.hp,
    str: stats.str,
    spd: stats.spd,
    imageUrl: image,
  });
  drawer.done = true;
  if (!checkEnd) return;
  if (r.players.every((p) => p.done)) endDrawRound();
  else broadcast();
}

function endDrawRound() {
  const r = room;
  if (!r || r.phase !== 'draw') return;
  // Timeout: take whatever is there (blank allowed), "Unnamed #n", random type, auto-roll.
  for (const p of r.players.filter((pl) => !pl.done)) {
    r.rolled[p.userId] ??= rollStats();
    addCreature(p.userId, `Unnamed #${r.round}`, rand(TYPES), blankDrawing(), false);
  }
  if (r.round < DRAW_ROUNDS) startDraw((r.round + 1) as 2 | 3);
  else startBattle();
}

// ---- Battle ---------------------------------------------------------------------------------

function startBattle() {
  const r = room!;
  clearTimers();
  r.phase = 'battle';
  r.phaseEndsAt = null;
  resetDone();
  const rosters: Record<string, Creature[]> = {};
  const active: Record<string, string> = {};
  for (const p of r.players) {
    rosters[p.userId] = r.creatures.filter((c) => c.ownerId === p.userId).sort((a, b) => a.round - b.round);
    active[p.userId] = rosters[p.userId]![0]!.id;
  }
  const now = Date.now();
  r.battle = {
    snapshot: { rosters, active, alivePlayers: r.players.map((p) => p.userId) },
    turn: 0,
    turnEndsAt: now,
    battleEndsAt: now + ms(TIMERS_MS.battleTotal),
    actions: {},
    lastTurnEvents: [],
  };
  later(() => finish(timerWinners(r.battle!.snapshot), 'timer'), ms(TIMERS_MS.battleTotal));
  nextTurn();
}

/**
 * Start the next turn. `playbackMs` is how long clients will spend animating the turn that just
 * resolved: the action timer and the bots only start after it, otherwise the turn times out
 * (auto-attack) while the player is still watching the last one, and turns chain on their own.
 */
function nextTurn(playbackMs = 0) {
  const b = room!.battle!;
  b.turn += 1;
  b.actions = {};
  b.turnEndsAt = Date.now() + playbackMs + turnMs();
  const turn = b.turn;
  later(() => room?.battle?.turn === turn && room.phase === 'battle' && resolve(), playbackMs + turnMs());
  for (const bot of room!.players.filter((p) => p.bot && b.snapshot.alivePlayers.includes(p.userId))) {
    later(() => {
      if (room?.phase !== 'battle' || room.battle?.turn !== turn) return;
      act(bot.userId, botChoose(bot.userId));
    }, playbackMs + ms(800 + Math.random() * 2500));
  }
  broadcast();
}

function botChoose(botId: string): BattleAction {
  const s = room!.battle!.snapshot;
  const mine = s.rosters[botId]!.find((c) => c.id === s.active[botId])!;
  const opponents = s.alivePlayers.filter((p) => p !== botId);
  const activeOf = (pid: string) => s.rosters[pid]!.find((c) => c.id === s.active[pid])!;

  // Low on HP? Sometimes switch to the healthiest bench creature.
  const bench = s.rosters[botId]!.filter((c) => c.hp > 0 && c.id !== mine.id);
  if (bench.length && mine.hp / mine.maxHp < 0.3 && Math.random() < 0.4) {
    const best = bench.reduce((a, c) => (c.hp > a.hp ? c : a));
    return { kind: 'switch', creatureId: best.id };
  }
  // Prefer a target we beat, then one that's low on HP.
  const scored = opponents.map((pid) => ({ pid, score: typeMultiplier(mine.type, activeOf(pid).type) * 10 - activeOf(pid).hp / 10 + Math.random() * 4 }));
  scored.sort((a, b) => b.score - a.score);
  return { kind: 'attack', targetPlayerId: scored[0]!.pid };
}

function act(playerId: string, action: BattleAction) {
  const b = room!.battle!;
  if (b.over) return;
  b.actions[playerId] = action;
  room!.players.find((p) => p.userId === playerId)!.done = true;
  if (b.snapshot.alivePlayers.every((p) => b.actions[p])) resolve();
  else broadcast();
}

function resolve() {
  const r = room!;
  const b = r.battle!;
  if (b.over) return;
  const result = resolveTurn(b.snapshot, b.actions, Math.random);
  b.snapshot = result.snapshot;
  b.lastTurnEvents = result.events;
  // Mirror HP back onto the room's creature list.
  const byId = new Map(Object.values(result.snapshot.rosters).flat().map((c) => [c.id, c]));
  r.creatures = r.creatures.map((c) => ({ ...c, hp: byId.get(c.id)?.hp ?? c.hp }));
  for (const p of r.players) {
    p.eliminated = !result.snapshot.alivePlayers.includes(p.userId);
    p.done = false;
  }
  receiveBattleTurn({ turn: b.turn, events: result.events });
  if (result.winnerIds) {
    b.over = true;
    // Let the final KO play out before Results replaces the battle screen.
    const t = b.turn;
    later(() => room?.battle?.turn === t && finish(result.winnerIds!, 'knockout'), playbackDuration(result.events.length));
    return;
  }
  nextTurn(playbackDuration(result.events.length)); // stale timers from the old turn check the turn number and do nothing
}

function finish(winnerIds: string[], endedBy: EndedBy) {
  const r = room;
  if (!r || r.phase !== 'battle') return;
  clearTimers();
  r.phase = 'results';
  r.results = { winnerIds, endedBy };
  r.phaseEndsAt = null;
  resetDone();

  const myId = me().userId;
  const names = new Map(r.players.map((p) => [p.userId, p.username]));
  const won = winnerIds.includes(myId);
  mockSaveMatch(
    myId,
    r.creatures
      .filter((c) => c.ownerId === myId)
      .map((c) => ({
        creatureId: c.id,
        name: c.name,
        type: c.type,
        maxHp: c.maxHp,
        str: c.str,
        spd: c.spd,
        prompt: c.prompt,
        promptAuthor: names.get(c.promptAuthorId) ?? '?',
        matchId: `${r.code}-${Date.now()}`,
        ownerWon: won,
        createdAt: new Date().toISOString(),
        imageUrl: c.imageUrl,
      })),
    won,
  );
  broadcast();
}

// ---- Event handlers (same names and acks as the real server) --------------------------------

type Handlers = { [E in EventName]: (payload: PayloadOf<E>) => AckOf<E> };

const requireRoom = () => room ?? fail('ROOM_NOT_FOUND', 'You are not in a room.');
const requirePhase = (phase: RoomState['phase']) => {
  const r = requireRoom();
  if (r.phase !== phase) fail('WRONG_PHASE', `That only works during ${phase}.`);
  return r;
};
const myPlayer = () => requireRoom().players.find((p) => p.userId === me().userId)!;

const handlers: Handlers = {
  'room:create': () => {
    clearTimers();
    room = freshRoom(newCode(), true);
    broadcast();
    botsTrickleIn();
    return { ok: true, code: room.code };
  },
  'room:join': ({ code }) => {
    const c = code.trim().toUpperCase();
    if (c.length !== ROOM_CODE_LENGTH || [...c].some((ch) => !ROOM_CODE_ALPHABET.includes(ch)))
      fail('ROOM_NOT_FOUND', 'Room codes are 4 letters (no I or O).');
    if (room?.code === c) {
      broadcast(); // reconnect: resume exactly where we were
      return { ok: true };
    }
    clearTimers();
    room = freshRoom(c, false);
    broadcast();
    later(() => room?.code === c && room.phase === 'lobby' && startPrompt(), ms(2500));
    return { ok: true };
  },
  'room:leave': () => {
    clearTimers();
    room = null;
    broadcast();
    return { ok: true };
  },
  'game:start': () => {
    const r = requirePhase('lobby');
    if (!myPlayer().isHost) fail('NOT_HOST', 'Only the host can start.');
    if (r.players.length < PLAYERS_PER_MATCH) fail('NOT_ENOUGH_PLAYERS', 'Waiting for 4 players.');
    startPrompt();
    return { ok: true };
  },
  'prompt:submit': ({ text }) => {
    requirePhase('prompt');
    const t = text.trim();
    if (t.length < LIMITS.promptMin || t.length > LIMITS.promptMax) fail('INVALID_PAYLOAD', `Prompts are ${LIMITS.promptMin}–${LIMITS.promptMax} characters.`);
    if (myPlayer().done) fail('ALREADY_SUBMITTED', 'You already sent a prompt.');
    submitPrompt(me().userId, t);
    return { ok: true };
  },
  'creature:roll': ({ round }) => {
    const r = requirePhase('draw');
    if (round !== r.round) fail('WRONG_PHASE', 'That round is over.');
    const id = me().userId;
    r.rolled[id] ??= rollStats(); // rolling twice returns the same stats
    broadcast();
    return { ok: true, ...r.rolled[id]! };
  },
  'drawing:submit': ({ round, name, type, image }) => {
    const r = requirePhase('draw');
    if (round !== r.round) fail('WRONG_PHASE', 'That round is over.');
    if (myPlayer().done) fail('ALREADY_SUBMITTED', 'Already submitted this round.');
    if (!r.rolled[me().userId]) fail('NOT_ROLLED', 'Roll your stats first.');
    const n = name.trim();
    if (n.length < LIMITS.nameMin || n.length > LIMITS.nameMax) fail('INVALID_PAYLOAD', `Names are ${LIMITS.nameMin}–${LIMITS.nameMax} characters.`);
    if (!TYPES.includes(type)) fail('INVALID_PAYLOAD', 'Pick a type.');
    if (Math.ceil((image.length * 3) / 4) > LIMITS.imageMaxBytes) fail('IMAGE_TOO_LARGE', 'Drawing is too large.');
    addCreature(me().userId, n, type, image);
    return { ok: true };
  },
  'battle:action': ({ turn, action }) => {
    const r = requirePhase('battle');
    const b = r.battle!;
    const id = me().userId;
    if (turn !== b.turn || b.over) fail('WRONG_PHASE', 'That turn is over.');
    if (!b.snapshot.alivePlayers.includes(id)) fail('WRONG_PHASE', 'You are spectating.');
    if (b.actions[id]) fail('ALREADY_SUBMITTED', 'You already acted this turn.');
    if (action.kind === 'attack' && (action.targetPlayerId === id || !b.snapshot.alivePlayers.includes(action.targetPlayerId)))
      fail('INVALID_PAYLOAD', 'Pick an opponent who is still in.');
    if (action.kind === 'switch') {
      const c = b.snapshot.rosters[id]!.find((x) => x.id === action.creatureId);
      if (!c || c.hp <= 0 || c.id === b.snapshot.active[id]) fail('INVALID_PAYLOAD', 'You can only switch to an alive bench creature.');
    }
    act(id, action);
    return { ok: true };
  },
  'game:playAgain': () => {
    requirePhase('results');
    if (!myPlayer().isHost) fail('NOT_HOST', 'Only the host can start again.');
    startPrompt();
    return { ok: true };
  },
};

export const mockTransport: GameTransport = {
  async emitAck(event, payload) {
    await new Promise((r) => setTimeout(r, 60)); // feel like a network hop
    try {
      return (handlers[event] as (p: typeof payload) => AckOf<typeof event>)(payload);
    } catch (e) {
      const err = e instanceof MockError ? { code: e.code, message: e.message } : { code: 'INTERNAL' as const, message: String(e) };
      return { ok: false, error: err } as AckOf<typeof event>;
    }
  },
};
