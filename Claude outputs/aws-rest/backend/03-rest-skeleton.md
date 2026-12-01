# REST API: rebuild `db/src/` (config, app, health)

**Labels:** feature, rest-api · **Depends on:** 02 · **Spec:** §6 REST API

`db/index.js` imports `./src/app.js`, `./src/config.js` and repository modules that were never committed, so `npm start` crashes. Rebuild them (decision of Dec 1: keep the REST API as a separate Node service in `db/`).

## Scope
- `src/config.js`: reads the vars from issue 02 and exits with one clear message naming the missing variable. `PORT` defaults to 3000.
- `src/app.js` → `createApp({ config, userRepository, galleryRepository, imageUrls })`. Dependencies are injected so tests use in-memory fakes. Includes:
  - `express.json({ limit: '16kb' })`;
  - `cors({ origin: true })` (bearer tokens, no cookies);
  - JSON 404;
  - an error handler that returns `{ error: "<message>" }`, the shape the web client already reads (`apps/web/src/lib/auth.ts`). Never leak stack traces.
- `GET /health` → `{ ok: true }` (Render health check).
- `index.js` wires the real AWS clients (keep today's file, fix imports to match). Rename `config.imagesBucket` / `IMAGES_BUCKET` to `s3Bucket` / `S3_BUCKET`.
