# Build the Windows installer against the production servers and test it on a second PC

**Labels:** release, windows · **Depends on:** 01, backend 02

## Why
The EXE loads the app from `file://` and talks to the servers cross-origin, so it only works across networks if it was built with the production `VITE_*` values. Both servers allow any origin (`cors_allowed_origins="*"`, `cors({ origin: true })`), so `file://` (Origin `null`) should be accepted, but nobody has tried it against Render yet.

## Scope
- [ ] With `apps/web/.env.production.local` from web 03 in place: `npm run windows:exe` → `apps/desktop/release/Sketchmon Setup <version>.exe`; attach it to the same GitHub Release.
- [ ] Install it on a **different** Windows PC on a different network (SmartScreen: More info → Run anyway), in a clean user account.

## Done when
- [ ] The installed app logs in, joins a room created on the web, and plays to Results.
- [ ] `Ctrl+Shift+I` shows no CORS or WebSocket errors in the console.
- [ ] Save on a creature writes a PNG through the native dialog (the image URL is a presigned S3 URL, fetched by `net.fetch` in `main.ts`).
