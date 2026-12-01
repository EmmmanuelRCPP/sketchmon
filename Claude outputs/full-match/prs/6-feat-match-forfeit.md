**Branch:** `feat/match-forfeit` → `feat/results-play-again` · Closes issue 06 "Mid-match disconnects and forfeits"

## Summary
- A mid-match disconnect gets the 15 s grace; after it, or right away on `room:leave`, the player forfeits.
- A forfeited player stays listed (`eliminated`, `connected: false`) so Results can show their creatures, but is out of play. They can join other rooms; re-joining this match → `IN_PROGRESS`.
- By phase:
  - **Prompt:** they get a fallback prompt, which is still drawn.
  - **Draw:** their unsubmitted work is skipped.
  - **Battle:** they leave the battle, so attacks on them fizzle.
- Phases no longer wait for a player who has left. The last player still in wins (`endedBy: "forfeit"`). Host passes to the lowest seat still in.
- README: the full events table and a "Dev test: a full 4-player match" guide.

## Test plan
- [x] `tests/test_flow_forfeit.py`. 158 passed.
- [x] A whole match (create → join → start → prompts → 3 draw rounds → 10-turn battle → results → Play again → disconnect/forfeit) driven through `GameServer`'s real handlers with a stubbed Socket.IO transport. Also checked: ack shapes, JSON-serialisable state, and `battle:turn` arriving before `room:state`.
- [ ] CI: the full suite including `tests/test_socket_server.py` against a real python-socketio.
- [ ] Manual: 4 browser tabs (`test1`–`test4`), `VITE_USE_MOCK=false`, a full match.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrFQYXjk9rgAC4JQ2Z2
