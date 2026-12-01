# Smoke-test script: 4 bot clients play a full match against the deployed servers

**Labels:** testing, tooling · **Depends on:** 02

## Why
Getting 4 people on 4 networks together is expensive, so every failed attempt costs an evening. A script that plays a whole match against the **public** URLs catches deploy problems first (wrong `JWT_SECRET` pair, expired AWS keys, CORS, a sleeping service, S3 403s), and proves the server side works before the human test (web issue 07).

## Scope
`scripts/smoke_match.py` (python-socketio client + `urllib`, no new runtime deps):
- [ ] `--api https://<api> --game https://<game>`; registers or logs in `smoke1`…`smoke4` through `POST /api/auth/{register,login}`.
- [ ] Connects 4 Socket.IO clients with those tokens; `room:create` then 3 × `room:join`; `game:start`.
- [ ] Submits prompts; each draw round does `creature:roll` + `drawing:submit` with a small valid PNG data URL; in battle, attacks a random opponent each turn until `results`.
- [ ] Checks along the way: every ack is `ok`, every `imageUrl` answers HTTP 200 (catches S3 403), and `phaseEndsAt` minus `serverNow` stays positive.
- [ ] At the end: `GET /api/gallery` for `smoke1` shows 3 new creatures.
- [ ] Exits non-zero with a one-line reason, and prints each phase with timings. Add a `--speed` note for local runs with short timers.
- [ ] README: how to run it, and that it writes to the shared demo tables (use only `smoke*` accounts).

## Done when
- [ ] `python scripts/smoke_match.py --api … --game …` passes against Render from a machine outside the dev network.
