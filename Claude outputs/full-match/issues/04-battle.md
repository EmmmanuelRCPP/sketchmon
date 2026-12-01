# Battle: Python turn resolver and the battle loop

**Labels:** feature, game-server · **Depends on:** 03 · **Spec:** §2 Battle, §5 `battle:action` / `battle:turn`, §6 dice and battle

## Scope
- `server/game/battle.py`: a pure port of `packages/shared/src/battle.ts` (`resolve_turn(snapshot, actions, rng)`, `timer_winners`), with the same event shapes as `BattleEvent`.
- Unit tests with a seeded RNG: type chart, damage bounds (min 1), speed order and random ties, switch-before-attack, fizzle on a KO'd target, KO'd attacker does nothing, auto-send, elimination, timer tiebreaks (alive count → HP → co-winners).
- Battle loop: rosters in round order, round-1 creature active, 10:00 battle timer, 30 s turn timer.
- `battle:action { turn, action }`: a wrong/stale turn or a spectator → `WRONG_PHASE`; once per turn → `ALREADY_SUBMITTED`; attack must target an opponent still in; switch only to an alive bench creature (`INVALID_PAYLOAD`).
- The turn resolves when every alive player has acted or the turn timer fires (missing players auto-attack a random opponent).
- After each turn: emit `battle:turn { turn, events }` to the room, **then** `room:state`. The next turn's timer starts after the client playback (800 ms per event + 400 ms), the same as the mock, so players aren't timed out while animations play.
- `room:state.battle = { turn, turnEndsAt, battleEndsAt, active, waitingOn, lastTurnEvents }`; `done` = acted this turn; `eliminated` mirrors the resolver.
- Knockout: when ≤ 1 player is left, results are shown after the final playback. The battle timer ending → `timerWinners`, `endedBy: "timer"`.
