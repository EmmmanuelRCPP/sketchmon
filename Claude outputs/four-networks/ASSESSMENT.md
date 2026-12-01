# How close are we to a match on 4 devices on 4 separate networks?

Assessed Dec 1, 2026, 23:00 (Moscow). Sketchmon local folder on `feat/rest-aws` (aadc92c); backend `LestathRiveraD/SocketGameServerBackend` at `master` c44377b and `feat/rest-api-aws` df66519.

## Verdict
**The game is built; shipping it isn't.** Every phase works end to end in code on both sides: lobby, prompt, 3 draw rounds, battle, results, play again, forfeits and reconnects. The shared rules contract is identical in both repos. What's missing for 4 networks is almost all integration and release work, plus two robustness fixes that only show up when players aren't on one machine.

## Status by layer
| Layer | Status | Gap |
| --- | --- | --- |
| Game logic (server) | Done on `master` | — |
| REST API + AWS (server) | Done, **not merged** (`feat/rest-api-aws`) | backend 01 |
| Real login + gallery (web) | Done, pushed, **not merged** (`feat/rest-aws`) | web 01 |
| Public servers (Render) | `render.yaml` ready; no evidence of a live deploy (couldn't reach `*.onrender.com` from here) | backend 02 |
| Web deploy (Vercel) | Not configured in the repo; the shared package needs a monorepo build command | web 02 |
| Android APK | **`apps/web/android/` doesn't exist**; no production env file | web 03 |
| Windows EXE | Build scripts ready; never built against production URLs | web 04 |
| AWS credentials | Learner Lab keys expire about every 4 h; then login fails and every drawing submit fails | backend 03 |
| Clocks across devices | Timers use each device's own clock; skew loses drawings at the draw deadline | backend 04 + web 05 |
| Flaky mobile networks | No resume or reconnect handling; default 45 s heartbeat; 15 s grace means forfeits | backend 06 + web 06 |
| Proof | No remote smoke test; the cross-platform match has never been run | backend 05 + web 07 |

## Already fine for multi-network (checked)
- CORS is open on both services (`*` / `origin: true`), so Capacitor (`https://localhost`) and Electron (`file://`) can connect.
- Sockets are keyed by user, not socket id; a reconnect re-sends `room:state`; the client re-emits `room:join` on connect.
- `max_http_buffer_size` is 1 MB, enough for 400 KB drawings; `uvicorn[standard]` provides WebSockets.
- The JWT shape matches between the REST API and the game server (HS256, `sub` + `username`, `exp` required).
- `packages/shared/contract/rules.json` is byte-for-byte the same as the backend's `contract/rules.json`.

## Order of work
1. **Blockers (nothing works across networks without these):** backend 01 → backend 02 → web 01 → web 02 / 03 / 04.
2. **High (a demo will likely fail without these):** backend 03 (credential expiry), backend 04 + web 05 (clock).
3. **Medium:** backend 06 + web 06 (mobile reconnects), backend 05 (smoke script).
4. **Final check:** web 07, the 4-device, 4-network match.

Issue files: `backend/` (→ SocketGameServerBackend) and `web/` (→ sketchmon). `bash create-issues.sh` opens them all with the gh CLI.
