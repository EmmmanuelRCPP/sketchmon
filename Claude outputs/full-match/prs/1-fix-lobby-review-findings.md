**Branch:** `fix/lobby-review-findings` → `master` · Closes issue 01 "Merge the review fixes for #7 / #8 into master"

## Summary
PR #11 merged only the first commit of the Socket.IO/rooms work. This is the second commit (`c452d6c`), cherry-picked cleanly onto master:
- 15 s lobby reconnect grace (dropped players and hosts no longer block the lobby);
- `game:start` needs all 4 players connected;
- `room:state` is re-sent on reconnect;
- abandoned rooms are deleted after 5 min;
- `ALLOW_DEV_LOGIN=0` in `.env.example`;
- CI workflow; old TCP server moved to `legacy/`.

## Test plan
- [x] `pytest` without the socket e2e file: 86 passed.
- [ ] CI runs `tests/test_socket_server.py` (needs `python-socketio`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrFQYXjk9rgAC4JQ2Z2
