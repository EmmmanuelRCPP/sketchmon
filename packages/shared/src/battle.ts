// Pure battle turn resolver. Source of truth: docs/SPEC.md sections 2 and 6.
// Owner: Role A. Must stay pure (no timers, no I/O) so it can be unit-tested with a seeded RNG.

import type { BattleAction, BattleEvent, Creature } from './types.js';
import { DAMAGE, typeMultiplier } from './rules.js';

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

function cloneSnapshot(s: BattleSnapshot): BattleSnapshot {
  const rosters: Record<string, Creature[]> = {};
  for (const [pid, list] of Object.entries(s.rosters)) rosters[pid] = list.map((c) => ({ ...c }));
  return { rosters, active: { ...s.active }, alivePlayers: [...s.alivePlayers] };
}

function activeCreature(s: BattleSnapshot, playerId: string): Creature | undefined {
  return s.rosters[playerId]?.find((c) => c.id === s.active[playerId]);
}

function pickRandom<T>(items: T[], rng: Rng): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
}

/** Fisher-Yates shuffle into a new array. */
function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Damage = max(1, round(STR x type multiplier x uniform 0.8-1.2)). */
export function rollDamage(attacker: Creature, defender: Creature, rng: Rng): { damage: number; multiplier: 0.5 | 1 | 2 } {
  const multiplier = typeMultiplier(attacker.type, defender.type);
  const spread = DAMAGE.randomMin + rng() * (DAMAGE.randomMax - DAMAGE.randomMin);
  const damage = Math.max(DAMAGE.minimum, Math.round(attacker.str * multiplier * spread));
  return { damage, multiplier };
}

/**
 * Resolve one battle turn.
 * Order: switches first, then attacks by SPD (desc, random ties), fizzles, KOs,
 * end-of-turn auto-send, eliminations. See spec section 2 "Battle turn resolution".
 *
 * A player in `alivePlayers` with no action, or an invalid one (bad switch, bad target),
 * auto-attacks a random opponent, the same as a turn timeout.
 */
export function resolveTurn(
  snapshot: BattleSnapshot,
  actions: Record<string, BattleAction>,
  rng: Rng,
): TurnResult {
  const s = cloneSnapshot(snapshot);
  const events: BattleEvent[] = [];
  const attacks: { playerId: string; targetPlayerId: string }[] = [];

  // Normalise every alive player's action.
  for (const pid of s.alivePlayers) {
    const action = actions[pid];
    const opponents = s.alivePlayers.filter((p) => p !== pid);

    if (action?.kind === 'switch') {
      const current = s.active[pid];
      const to = s.rosters[pid]?.find((c) => c.id === action.creatureId);
      if (to && to.hp > 0 && to.id !== current) {
        // 1. Switches resolve first, in seat/alive order (they cannot affect each other).
        s.active[pid] = to.id;
        events.push({ kind: 'switch', playerId: pid, fromId: current ?? '', toId: to.id });
        continue;
      }
    }

    let target =
      action?.kind === 'attack' && opponents.includes(action.targetPlayerId) ? action.targetPlayerId : undefined;
    target ??= pickRandom(opponents, rng);
    if (target) attacks.push({ playerId: pid, targetPlayerId: target });
  }

  // 2. Attacks by SPD, highest first. Shuffle, then stable sort, so ties are random.
  const spdOf = (pid: string) => activeCreature(s, pid)?.spd ?? 0;
  const ordered = shuffle(attacks, rng).sort((a, b) => spdOf(b.playerId) - spdOf(a.playerId));

  for (const { playerId, targetPlayerId } of ordered) {
    const attacker = activeCreature(s, playerId);
    if (!attacker || attacker.hp <= 0) continue; // KO'd earlier this turn: does nothing.

    const defender = activeCreature(s, targetPlayerId);
    if (!s.alivePlayers.includes(targetPlayerId) || !defender || defender.hp <= 0) {
      events.push({ kind: 'fizzle', attackerId: attacker.id, targetPlayerId });
      continue;
    }

    const { damage, multiplier } = rollDamage(attacker, defender, rng);
    defender.hp = Math.max(0, defender.hp - damage);
    events.push({
      kind: 'attack',
      attackerId: attacker.id,
      targetId: defender.id,
      damage,
      multiplier,
      ko: defender.hp === 0,
    });
  }

  // 3. End of turn: auto-send the next alive creature in roster order, or eliminate.
  for (const pid of [...s.alivePlayers]) {
    const current = activeCreature(s, pid);
    if (current && current.hp > 0) continue;
    const next = s.rosters[pid]?.find((c) => c.hp > 0);
    if (next) {
      s.active[pid] = next.id;
      events.push({ kind: 'autoSend', playerId: pid, creatureId: next.id });
    } else {
      s.alivePlayers = s.alivePlayers.filter((p) => p !== pid);
      events.push({ kind: 'eliminated', playerId: pid });
    }
  }

  const result: TurnResult = { snapshot: s, events };
  if (s.alivePlayers.length <= 1) result.winnerIds = [...s.alivePlayers];
  return result;
}

/**
 * Winners when the 10:00 battle timer runs out (spec section 2 "Timer win conditions"):
 * most alive creatures, then most total remaining HP, otherwise co-winners.
 */
export function timerWinners(snapshot: BattleSnapshot): string[] {
  const score = (pid: string) => {
    const alive = (snapshot.rosters[pid] ?? []).filter((c) => c.hp > 0);
    return { count: alive.length, hp: alive.reduce((sum, c) => sum + c.hp, 0) };
  };
  let best: string[] = [];
  let bestScore = { count: -1, hp: -1 };
  for (const pid of snapshot.alivePlayers) {
    const sc = score(pid);
    if (sc.count > bestScore.count || (sc.count === bestScore.count && sc.hp > bestScore.hp)) {
      best = [pid];
      bestScore = sc;
    } else if (sc.count === bestScore.count && sc.hp === bestScore.hp) {
      best.push(pid);
    }
  }
  return best;
}
