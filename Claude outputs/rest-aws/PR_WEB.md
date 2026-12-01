**Branch:** `feat/rest-aws` → `main`

Closes the web issues "Log in through the REST API", "Gallery screen on the real /api/gallery", and the config part of "Production URLs and the cross-platform end-to-end check".

## Summary
- **Real accounts:** login and register call `POST /api/auth/{login|register}` on `VITE_SERVER_URL` and show the server's `{ error }` message. The dev-only `/dev/token` login is removed (decision of Dec 1). At startup, a saved token is checked with `GET /api/me`; a 401 logs the user out, while being offline keeps the login.
- **Gallery:** loads `GET /api/gallery` and `/api/gallery/stats` with the bearer token. Adds an error state with Try again, and a 401 logs out. Presigned image URLs last about 1 h, so the screen refetches after 50 min (when visible) and once if an image fails to load. The type filter stays client-side, since the full list is already loaded. The localStorage mock is kept only for `VITE_USE_MOCK=true`.
- **Config:** `VITE_SOCKET_URL` no longer falls back to `VITE_SERVER_URL` (two services now); `.env.example`, README and `docs/BUILDING.md` updated.
- New `lib/http.ts`: a small JSON client with `ApiError(status, message)`.

## Test plan
- [x] Type-checked the changed files against `packages/shared` (stubbed npm packages; no new errors beyond those from the stubs).
- [ ] `npm run typecheck` and `npm run build -w @sketchmon/web` locally.
- [ ] With both backend services running: register `test1`–`test4`, a wrong password shows the error, play a match, each Gallery shows 3 creatures with images and correct stats.
- [ ] Battle sprites are cut out (needs `npm run s3:cors` on the bucket once).
- [ ] Release: Vercel env `VITE_SERVER_URL`, `VITE_SOCKET_URL`, `VITE_WEB_URL`, `VITE_USE_MOCK=false`; rebuild the APK and EXE against the Render URLs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrFQYXjk9rgAC4JQ2Z2
