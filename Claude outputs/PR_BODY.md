## Summary

Moves the game server from the raw TCP chat loop to **python-socketio over ASGI (uvicorn)** and adds the **in-memory room manager, lobby events and the personalised `room:state`**.

Closes #7
Closes #8

### #7 — Socket.IO, JWT auth and the ack envelope
- `python -m server [--host] [--port]`; `PORT` from the environment wins (Render) and then binds `0.0.0.0`.
- CORS `*`, `max_http_buffer_size` 1 MB, `GET /health` → `{ "ok": true }`.
- JWT checked on connect (HS256, `exp` required, `sub` + `username`); bad tokens are refused with `UNAUTHORIZED`.
- One live socket per user: a new connection for the same user replaces the old one.
- `ok(...)` / `fail(code, message)` on every C→S handler; payloads validated with pydantic → `INVALID_PAYLOAD`; unexpected errors → `INTERNAL`.
- `server/config.py` validates env vars and exits at startup without `JWT_SECRET`.
- Dev only (`ALLOW_DEV_LOGIN=1`): `POST /dev/token` and a `ping` event that shows the ack envelope.

### #8 — Rooms, lobby events and `room:state`
- `server/game/rules.py` reads `contract/rules.json` (exported from `packages/shared/src/rules.ts`).
- `RoomManager`: 4-letter codes without I/O (regenerated on collision), seats 0–3 in join order, one room per user, host passes to the lowest occupied seat, `ROOM_NOT_FOUND` / `ROOM_FULL` / `IN_PROGRESS`, idempotent re-join.
- `game:start`: host only, exactly 4 players, lobby only → `prompt` (timers come with the next issue).
- `build_room_state(room, user_id)` matches `RoomState` (camelCase, epoch ms, optional keys omitted) with the draw/battle visibility rule; `room:state` goes to each player after every change, before the ack.
- Empty rooms are deleted after 5 minutes (injectable delay in tests).

### Review fixes (second commit)
| Finding | Change |
| --- | --- |
| Disconnected players kept their seat forever, abandoned rooms were never deleted, a dropped host blocked the lobby | **Lobby:** a player still disconnected after `reconnectGrace` (15 s) is removed like `room:leave` and host passes on. **Mid-match:** the seat is kept (forfeit issue). A room where nobody is connected is deleted after 5 min; a join or reconnect cancels it. |
| Reconnect did not re-send state (spec 5) | The server re-sends `room:state` to the reconnecting socket right away. Re-emitting `room:join` still works. |
| `game:start` could start with a disconnected player | Needs all 4 connected, otherwise `NOT_ENOUGH_PLAYERS`. |
| `.env.example` had `ALLOW_DEV_LOGIN=1` | Now `0`, and the server warns if it is on while `PORT` is set. |
| Hard-coded `max_length=16` on `room:join` | Any string is accepted; malformed codes get `ROOM_NOT_FOUND` and are not echoed back. |
| Old TCP server left as dead code | Moved to `legacy/` with a README (not imported, not tested). |
| Minor | `HEAD /health` has no body; oversized `/dev/token` bodies get 413; `pytest-asyncio>=0.24`; the lobby e2e test waits for state instead of relying on event order; CI workflow `.github/workflows/tests.yml`. |

### Notes for later issues
- `Room.forfeit` is still a stub that removes the player. The forfeit issue should keep them visible as eliminated (spec: a forfeit keeps their creatures in results).
- The error codes used here (`NOT_HOST`, `NOT_ENOUGH_PLAYERS`, `WRONG_PHASE`, `INVALID_PAYLOAD`) are already in `packages/shared/src/events.ts`, so the shared package needs no change.
- Local web login: put `ALLOW_DEV_LOGIN=1` in your local `.env` (it is now off in `.env.example`).

## Test plan
- [x] `pytest tests/test_rooms.py tests/test_config_auth.py tests/test_acks_http.py`: 86 passed.
- [x] Simulated the Socket.IO handlers (connect/disconnect, reconnect state, lobby grace, start with a disconnected player, abandoned-match cleanup, replaced socket).
- [ ] `pip install -r requirements-dev.txt && pytest`: full suite including `tests/test_socket_server.py` (real uvicorn + `socketio.AsyncClient`). **Not run yet**: these e2e tests need `python-socketio`, which could not be installed where the changes were made. CI runs it on this PR.
- [ ] Manual: 4 browser tabs (`test1`–`test4`) against the web app with `VITE_USE_MOCK=false`; create, join, start; close the host tab in the lobby and check the host moves after ~15 s.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrF5Ff1q7yyxEQ7nmbz
