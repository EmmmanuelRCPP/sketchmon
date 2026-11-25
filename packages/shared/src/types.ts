// Core game types. Source of truth: docs/SPEC.md section 5.
// Owner: Role A. Do not change without a PR reviewed by the client side.

export type CreatureType = 'rock' | 'paper' | 'scissors';
export type Phase = 'lobby' | 'prompt' | 'draw' | 'battle' | 'results';

export interface PlayerPublic {
  userId: string;
  username: string;
  seat: 0 | 1 | 2 | 3;
  isHost: boolean;
  connected: boolean;
  eliminated: boolean; // battle only
  done: boolean; // submitted in the current phase/round
}

export interface Creature {
  id: string;
  ownerId: string; // the drawer
  promptAuthorId: string;
  prompt: string;
  round: 1 | 2 | 3;
  name: string;
  type: CreatureType;
  maxHp: number;
  hp: number;
  str: number;
  spd: number;
  imageUrl: string; // presigned S3 GET, ~1 h
}

export interface RolledStats {
  hp: number;
  str: number;
  spd: number;
}

export type BattleAction =
  | { kind: 'attack'; targetPlayerId: string }
  | { kind: 'switch'; creatureId: string };

export type BattleEvent =
  | { kind: 'switch'; playerId: string; fromId: string; toId: string }
  | {
      kind: 'attack';
      attackerId: string;
      targetId: string;
      damage: number;
      multiplier: 0.5 | 1 | 2;
      ko: boolean;
    }
  | { kind: 'fizzle'; attackerId: string; targetPlayerId: string }
  | { kind: 'autoSend'; playerId: string; creatureId: string }
  | { kind: 'eliminated'; playerId: string };

export interface BattleState {
  turn: number;
  turnEndsAt: number; // epoch ms
  battleEndsAt: number; // epoch ms
  active: Record<string, string>; // playerId -> creatureId
  waitingOn: string[]; // playerIds who have not acted this turn
  lastTurnEvents: BattleEvent[];
}

export interface DrawAssignment {
  round: number;
  prompt: string;
  rolled?: RolledStats;
}

export type EndedBy = 'knockout' | 'timer' | 'forfeit';

export interface RoomState {
  code: string;
  phase: Phase;
  round: 0 | 1 | 2 | 3;
  phaseEndsAt: number | null; // epoch ms, for the countdown
  players: PlayerPublic[];
  me: { userId: string; assignment?: DrawAssignment };
  creatures: Creature[]; // only those visible to this player
  battle?: BattleState;
  results?: { winnerIds: string[]; endedBy: EndedBy };
}

// REST API shapes (section 6)
export interface AuthUser {
  userId: string;
  username: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface GalleryCreature {
  creatureId: string;
  name: string;
  type: CreatureType;
  maxHp: number;
  str: number;
  spd: number;
  prompt: string;
  promptAuthor: string;
  matchId: string;
  ownerWon: boolean;
  createdAt: string; // ISO
  imageUrl: string; // presigned S3 GET
}

export interface GalleryStats {
  matches: number;
  wins: number;
  creatures: number;
}
