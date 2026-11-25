// Game constants. Source of truth: docs/SPEC.md section 2.
// Client and server both read these, so they can never disagree.

import type { CreatureType } from './types.js';

export const PLAYERS_PER_MATCH = 4;

/** Room codes: 4 letters, no I or O. */
export const ROOM_CODE_LENGTH = 4;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export const TIMERS_MS = {
  prompt: 3 * 60_000,
  drawRound: 3 * 60_000, // covers draw + name + type + roll
  battleTotal: 10 * 60_000,
  battleTurn: 30_000,
  reconnectGrace: 15_000,
  emptyRoomCleanup: 5 * 60_000,
} as const;

export const LIMITS = {
  promptMin: 1,
  promptMax: 80,
  nameMin: 1,
  nameMax: 24,
  usernameMin: 3,
  usernameMax: 16,
  usernamePattern: /^[a-zA-Z0-9_]+$/,
  passwordMin: 8,
  imageMaxBytes: 400 * 1024,
} as const;

export const DRAW_ROUNDS = 3;

/** Stat rolls. HP = 19 + d31 (20-50), STR = d20, SPD = d20. */
export const STATS = {
  hpBase: 19,
  hpDie: 31,
  strDie: 20,
  spdDie: 20,
} as const;

export const DAMAGE = {
  randomMin: 0.8,
  randomMax: 1.2,
  minimum: 1,
} as const;

/** BEATS[a] = the type that a beats. Rock > Scissors > Paper > Rock. */
export const BEATS: Record<CreatureType, CreatureType> = {
  rock: 'scissors',
  scissors: 'paper',
  paper: 'rock',
};

export function typeMultiplier(attacker: CreatureType, defender: CreatureType): 0.5 | 1 | 2 {
  if (BEATS[attacker] === defender) return 2;
  if (BEATS[defender] === attacker) return 0.5;
  return 1;
}

/** In draw round r (1-3), the player in seat i draws the prompt written by seat (i + r) mod 4. */
export function promptSeatFor(seat: number, round: number): number {
  return (seat + round) % PLAYERS_PER_MATCH;
}

export const FALLBACK_PROMPTS = [
  'a toaster with wings',
  'a very angry cactus',
  'a cloud that lifts weights',
  'a snail wearing armor',
  'a shy volcano',
  'a cat made of spaghetti',
] as const;
