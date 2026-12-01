# Send the server's clock in `room:state` so clients on other networks count down correctly

**Labels:** contract, bug · **Web counterpart:** web 05 · **Changes:** `packages/shared` (needs review from both repos)

## Why
All deadlines are absolute epoch ms (`phaseEndsAt`, `battle.turnEndsAt`, `battle.battleEndsAt`), and clients compare them with their **own** `Date.now()` (`Timer.tsx` `useSecondsLeft`). That's fine for 4 tabs on one laptop. Across 4 devices it isn't: phone and PC clocks are often seconds off, and a manually set clock can be minutes off.

What breaks:
- **Draw rounds:** `DrawScreen` auto-submits when *its* clock shows ≤ 1.5 s left. If the device clock is slow, the server's timer fires first and auto-submits for the player, so their real drawing is lost. If it's fast, the client cuts the drawing short.
- Countdowns differ between players, and the turn timer looks wrong in battle.

## Scope
- [ ] Add `serverNow: number` (epoch ms, `flow.now_ms()`) to every `room:state` in `server/game/view.py` (`build_room_state`), and to `battle:turn`.
- [ ] Update the shared contract (`packages/shared/src/types.ts`, `RoomState.serverNow`) through a PR in the sketchmon repo. Bump nothing else.
- [ ] Update `tests/fixtures/room_state_lobby.json` and the view tests (the key must always be present).

## Done when
- [ ] Every `room:state` and `battle:turn` carries `serverNow`, and the fixture test pins the shape.
