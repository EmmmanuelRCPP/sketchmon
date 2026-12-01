# Phase timers and the prompt phase

**Labels:** feature, game-server · **Depends on:** 01 · **Spec:** §2 Phases 2, §5 `prompt:submit`, §6 state machine

After `game:start` the room sits in `prompt` forever: there's no timer and no `prompt:submit` handler.

## Scope
- A phase-timer helper on the room: one `phase_timer`, cleared on every transition and when the room closes; `phaseEndsAt` sent as epoch ms.
- An injectable clock (`now_ms`) and RNG so tests can run the whole flow without waiting.
- `game:start` → `prompt` with `phaseEndsAt = now + 3:00`.
- `prompt:submit { text }`: trims, 1–80 characters (`INVALID_PAYLOAD`), once per player (`ALREADY_SUBMITTED`), prompt phase only (`WRONG_PHASE`). Sets `done`.
- The phase ends when all 4 have submitted or the timer fires; anyone missing gets a random `FALLBACK_PROMPTS` entry. Then → draw round 1 (issue 03).
- A timer-driven change re-broadcasts `room:state` through `on_change`.

## Done when
- [ ] Unit tests cover: submit, validation, duplicate, timeout fallback, all-submitted early end, and a stale timer firing after the phase already ended.
