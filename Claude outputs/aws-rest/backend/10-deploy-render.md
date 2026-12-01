# Deploy the game server and the REST API on Render

**Labels:** infra · **Depends on:** 05, 06, 08, 09

## Scope
- **Game server**: a Render Web Service (Python).
  - Build: `pip install -r requirements.txt`. Start: `python -m server`. Health: `/health`.
  - Env from issue 02, with `ALLOW_DEV_LOGIN=0`.
- **REST API**: a Render Web Service (Node).
  - Root `db/`. Build: `npm ci`. Start: `npm start`. Health: `/health`.
  - Env from issue 02.
- The same `JWT_SECRET` on both; generate a fresh one, never the local-dev one.
- Optional: `render.yaml` describing both services.
- The free tier sleeps: open both `/health` URLs a few minutes before a demo.

## Done when
- [ ] Both URLs answer `/health` over HTTPS; a token from the REST API connects to the game server's socket.
