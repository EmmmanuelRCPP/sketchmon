# Deploy the web app to Vercel against the production servers

**Labels:** infra, blocker · **Depends on:** 01, backend 02

## Why
Two of the four players will be on the web (spec test plan), possibly on a phone browser on mobile data via the QR join link. That needs a public HTTPS URL built with the production `VITE_*` values. No deployment is configured in the repo yet (no `vercel.json`).

## Scope
- [ ] Vercel project from this repo. `apps/web` depends on the `@sketchmon/shared` workspace, which must be **built first**, so:
  - Root directory: repo root (or `apps/web` with "include files outside root" on).
  - Install: `npm ci` · Build: `npm run build:web` · Output: `apps/web/dist` · Node 22.
- [ ] Env (Production): `VITE_SERVER_URL=https://<api>.onrender.com`, `VITE_SOCKET_URL=https://<game>.onrender.com`, `VITE_WEB_URL=https://<project>.vercel.app`, `VITE_USE_MOCK=false`.
- [ ] Optionally commit a `vercel.json` with the build settings above, so they don't live only in the dashboard.

## Done when
- [ ] From a phone on mobile data, the Vercel URL loads, you can register, and the "Connecting to the game server…" banner disappears.
- [ ] The lobby's QR / copy link (`VITE_WEB_URL/#/join/CODE`) opens on another phone and joins the room after login.
- [ ] No errors in the browser console.
