# Merge `feat/rest-api-aws` into `master`

**Labels:** release, blocker · **Blocks:** 02, 03, 05 · **Web counterpart:** web 01

## Why
`master` (c44377b, the forfeit merge) has no accounts and no AWS. Render deploys from `master`, so a deployed game server today would have no REST API (`db/` is only `index.js`), no `render.yaml`, no S3 drawings and no match saves. Players on different devices can't register or log in, because the web app no longer has a dev login.

Everything needed sits on `feat/rest-api-aws` (9 commits, last df66519, 46 files): `db/src/` REST API, `server/aws.py`, `server/match_store.py`, the S3 image store, `render.yaml`, Learner Lab credential handling, and the Windows `.env` fixes.

## Scope
- [ ] Open the PR (body: `Claude outputs/rest-aws/PR_BACKEND.md` in the sketchmon folder) and get one approval.
- [ ] CI green on both jobs: `pytest` and `rest-api` (`db/package-lock.json` already has zod).
- [ ] Merge, then delete the stale branches already merged (`feat/battle`, `feat/draw-rounds`, `feat/prompt-phase`, `feat/results-play-again`, `feat/match-forfeit`, `issue7_8`, …) so nobody deploys the wrong one.

## Done when
- [ ] `master` contains `render.yaml`, `db/src/app.js` and `server/aws.py`, and CI passes on `master`.
