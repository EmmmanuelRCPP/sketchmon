**Branch:** `feat/results-play-again` → `feat/battle` · Closes issue 05 "Results and Play again"

## Summary
- `room:state.results { winnerIds, endedBy }`.
- `MatchFlow.on_match_end` hook for the AWS save (issue 07). Errors are logged and never break the results screen.
- `game:playAgain` (host, results only): if the same 4 players are connected → prompt with a fresh match, otherwise → lobby. Anyone still disconnected gets the lobby grace.
- Leaving or disconnecting during results frees the seat, as in the lobby.

## Test plan
- [x] `tests/test_flow_results.py` (includes Play again twice in a row). 147 passed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrFQYXjk9rgAC4JQ2Z2
