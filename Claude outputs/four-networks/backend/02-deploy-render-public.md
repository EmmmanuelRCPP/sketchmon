# Deploy both services publicly on Render and verify them from outside the LAN

**Labels:** infra, blocker · **Depends on:** 01 · **Supersedes:** "Deploy the game server and the REST API on Render" if it is still open

## Why
Four devices on four networks can only meet on a public HTTPS server. Nothing in either repo points at a deployed URL yet: `apps/web/.env.example` still uses `localhost:3000` / `localhost:5000`, and there is no `.env.production.local`. Android also refuses plain HTTP (`allowMixedContent: false`, no cleartext).

## Scope
- [ ] Render → New → Blueprint → this repo (`render.yaml`): `sketchmon-game` (Python, `python -m server`) and `sketchmon-api` (Node, `db/`), both in Oregon and sharing the `sketchmon-shared` env group.
- [ ] Fill in the `sync: false` values: a **fresh** 64-character `JWT_SECRET` (not the local one) and the current Learner Lab `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_SESSION_TOKEN`. `ALLOW_DEV_LOGIN=0`.
- [ ] Keep **one instance** of `sketchmon-game`, with one uvicorn worker (today's default). Rooms live in memory, so a second instance or worker would split players across processes and break `room:join` and polling transports.
- [ ] Post both public URLs in the team chat and in the README. The web, Android and Windows builds bake them in.

## Done when
From a phone on **mobile data** (not the dev Wi-Fi):
- [ ] `https://<game>.onrender.com/health` and `https://<api>.onrender.com/health` return `{"ok":true}`.
- [ ] A token from `POST <api>/api/auth/login` opens a Socket.IO connection to `<game>` (e.g. with backend issue 05's smoke script).
- [ ] The free tier sleeps after ~15 min idle. Open both `/health` URLs about 5 minutes before any test or demo.
