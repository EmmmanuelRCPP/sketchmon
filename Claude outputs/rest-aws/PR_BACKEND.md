**Branch:** `feat/rest-api-aws` → `master`

Closes the backend issues "AWS setup", "Shared env and JWT contract", "REST API: rebuild db/src", "users repository and table scripts", "register, login, /api/me", "gallery and stats", "tests and CI job", "Game server: store drawings in S3", "save the match to DynamoDB", "Deploy on Render". Also includes the `.env`-on-Windows fix (`fix/dotenv-windows`).

## Summary
**REST API (`db/`, Node 22.9+, Express 5)**
- Rebuilt `db/src/`: zod-validated config, JSON errors `{ error }`, `/health`.
- Accounts: register (201/400/409, conditional put so a name is never overwritten), login (one 401 for every bad login), `/api/me`. bcrypt cost 10; JWT HS256 `{ sub, username }`, 7 days. The game server accepts these tokens.
- Gallery: `GET /api/gallery?type=` (newest first, paginated, presigned S3 URLs) and `/api/gallery/stats`, shaped like `GalleryCreature`.
- Scripts `npm run db:create-tables` and `npm run db:check`.
- Reads `../.env` (shared with the game server), then `db/.env`. `IMAGES_BUCKET` → `S3_BUCKET`.

**Game server (`server/`)**
- Drawings go to `s3://sketchmon-drawings-heterogeneas/drawings/{matchId}/{creatureId}.{ext}`. The upload runs in a worker thread *before* the creature is committed; a failed upload returns `INTERNAL` and creates nothing. `imageUrl` is a presigned SigV4 GET valid for 1 h.
- At Results, the 12 creatures + 1 match are written in one `BatchWriteItem` in the background, with unprocessed items retried once; a failure is only logged.
- Without `S3_BUCKET` / `DDB_*`, it behaves as before (in-memory images, no save), so CI and offline dev need no AWS.

**Ops**
- `render.yaml`: `sketchmon-game` + `sketchmon-api` with a shared env group.
- README: configuration table, AWS setup, REST API, dev test.
- CI: a new `rest-api` job (`npm ci && npm test`).

## ⚠️ Before CI passes
`zod` was added to `db/package.json` (and the unused `dotenv` removed), but `package-lock.json` could not be regenerated offline. Run `cd db && npm install`, then commit `db/package-lock.json` on this branch.

## Test plan
- [x] `pytest`: 175 passed (14 new AWS tests with botocore Stubber: upload, presigned URL, the commit race, timeout blanks, batch items, retry, failures).
- [x] A full 4-player match through the socket handlers with a fake S3 client: 12 uploads awaited, presigned URLs in `room:state`, the match save called once.
- [x] `db` tests: 28 passed (auth, gallery, repositories with a fake DynamoDB client, config), run against stand-ins for express/jsonwebtoken/bcryptjs because packages couldn't be installed in the sandbox.
- [ ] CI with the real npm packages (after the lockfile commit).
- [ ] Manual: `npm run db:check` with the real keys; register in the web app, play a match, see the gallery.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrFQYXjk9rgAC4JQ2Z2
