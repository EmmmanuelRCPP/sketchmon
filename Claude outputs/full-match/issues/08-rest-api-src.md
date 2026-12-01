# REST API: `db/src/` is missing from the repo

**Labels:** bug, data (Role D) · **Not needed for the dev test** (testers log in through `/dev/token`)

`db/index.js` imports `./src/app.js`, `./src/config.js`, `./src/repositories/dynamoUserRepository.js` (and on `feat/gallery-api` also `dynamoGalleryRepository.js` and `storage/imageUrls.js`), but `db/src/` is not committed on any branch, so `npm start` in `db/` crashes. `package.json` also points at `scripts/check-connection.js` and `scripts/create-users-table.js`, which are missing too.

- [ ] Commit `db/src/` and `db/scripts/` (check `.gitignore` and `git status` on the machine that has them).
- [ ] Sign tokens with the same `JWT_SECRET` and payload (`{ sub, username }`, HS256, 7 days) as the game server.
- [ ] Then point `apps/web/src/lib/auth.ts` at `/api/auth/{login,register}` (web repo).
