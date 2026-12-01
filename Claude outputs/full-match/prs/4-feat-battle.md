**Branch:** `feat/battle` → `feat/draw-rounds` · Closes issue 04 "Battle"

## Summary
- `server/game/battle.py`: pure port of `packages/shared/src/battle.ts` (`resolve_turn`, `timer_winners`), with JS-style rounding (`Math.round`) and events shaped exactly like `BattleEvent`.
- Battle loop: 30 s turns, 10:00 battle timer, round-1 creatures active.
- `battle:action` validation:
  - a stale turn or a spectator → `WRONG_PHASE`;
  - only one action per turn;
  - attacks must target an opponent still in;
  - switches only to an alive bench creature.
- A turn resolves when all players still in have acted, or when the timer fires; anyone who didn't act auto-attacks.
- `battle:turn { turn, events }` goes to the room right before `room:state`. The next turn's timer starts after the client playback (800 ms/event + 400 ms, from `useStore.ts`).
- A knockout shows results after the final playback; the battle timer ending applies the timer tiebreaks.

## Test plan
- [x] `tests/test_battle_resolver.py` (seeded RNG, every rule in spec §2) and `tests/test_flow_battle.py`. 139 passed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrFQYXjk9rgAC4JQ2Z2
