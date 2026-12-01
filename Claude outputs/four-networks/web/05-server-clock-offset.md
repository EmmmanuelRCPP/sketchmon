# Count down on the server's clock, not the device's

**Labels:** bug, contract · **Depends on:** backend 04 (adds `serverNow`)

## Why
`useSecondsLeft` in `components/Timer.tsx` compares server deadlines with the device's `Date.now()`. On 4 different devices those clocks disagree, and `DrawScreen` uses that number to auto-submit at 1.5 s left (`AUTO_SUBMIT_AT`). A player whose clock is a few seconds slow loses their drawing to the server's own timeout submit. A player whose clock is fast gets cut off early. See backend 04 for the full picture.

## Scope
- [ ] `packages/shared/src/types.ts`: `RoomState.serverNow: number` (same PR as the backend change; both repos review it), plus `serverNow` on the `battle:turn` payload.
- [ ] Store: on every `room:state`, keep `clockOffset = serverNow − Date.now()`. Smooth it over the last few samples so one slow packet doesn't make the countdown jump.
- [ ] `useSecondsLeft` (and so `Timer`, `RingTimer`, `BattleScreen`, the `DrawScreen` auto-submit) uses `Date.now() + clockOffset`.
- [ ] Raise `AUTO_SUBMIT_AT` to ~3 s, to leave room for a slow mobile upload of a ~400 KB drawing.
- [ ] Mock server: send `serverNow` too.

## Done when
- [ ] With the device clock set 30 s ahead or behind, the countdown still matches another device within ~1 s, and a drawing submitted in the last 5 s still arrives as the player's own drawing.
