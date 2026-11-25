// Pure battle turn resolver. Source of truth: docs/SPEC.md sections 2 and 6.
// Owner: Role A. Must stay pure (no timers, no I/O) so it can be unit-tested with a seeded RNG.

import type { BattleAction, BattleEvent, Creature } from './types.js';

/** Returns a float in [0, 1). Inject Math.random in production and a seeded generator in tests. */
export type Rng = () => number;

export interface BattleSnapshot {
  /** playerId -> their 3 creatures in roster order (round 1, 2, 3). */
  rosters: Record<string, Creature[]>;
  /** playerId -> active creatureId. */
  active: Record<string, string>;
  /** Players still in the battle (not eliminated, not forfeited). */
  alivePlayers: string[];
}

export interface TurnResult {
  snapshot: BattleSnapshot;
  events: BattleEvent[];
  /** Set when one player (or none) is left standing. */
  winnerIds?: string[];
}

/**
 * Resolve one battle turn.
 * Order: switches first, then attacks by SPD (desc, random ties), fizzles, KOs,
 * end-of-turn auto-send, eliminations. See spec section 2 "Battle turn resolution".
 */
export function resolveTurn(
  _snapshot: BattleSnapshot,
  _actions: Record<string, BattleAction>,
  _rng: Rng,
): TurnResult {
  throw new Error('TODO (Role A): implement resolveTurn per docs/SPEC.md section 2');
}
