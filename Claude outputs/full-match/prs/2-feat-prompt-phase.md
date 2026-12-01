**Branch:** `feat/prompt-phase` → `fix/lobby-review-findings` · Closes issue 02 "Phase timers and the prompt phase"

## Summary
- `server/game/flow.py` (`MatchFlow`): the match state machine, with an injected clock, RNG and scheduler. Every transition clears the phase timers and bumps `phase_seq`, so a stale timer does nothing.
- `game:start` → `prompt` with a 3:00 `phaseEndsAt`.
- `prompt:submit { text }`: 1–80 chars, once per player.
- The phase ends when all have submitted or the timer fires; missing prompts get a random `FALLBACK_PROMPTS` entry.
- Timer-driven changes are re-broadcast through `RoomManager.on_change`.
- Tests use a new `FakeTime` (clock + scheduler) in `conftest.py`.

## Test plan
- [x] `tests/test_flow_prompt.py`; 4 lobby tests updated (start now sets a deadline). 95 passed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrFQYXjk9rgAC4JQ2Z2
