# Keep matches playable when the Learner Lab credentials expire

**Labels:** bug, aws, high · **Depends on:** 01

## Why
The Learner Lab keys (`ASIA…` + `AWS_SESSION_TOKEN`) die when the lab session ends (~4 h). On the deployed servers that breaks the match in three places:

1. **REST API:** `register` / `login` hit DynamoDB and return 500, so nobody can log in, and with no login there's no match.
2. **Game server, `drawing:submit`:** `app.py` awaits `images.upload(...)` and turns any `UploadError` into `INTERNAL "Couldn't save your drawing, try again."`. No creature is committed, so **every** manual submit fails until the round timer auto-submits a blank-ish canvas (the background `put` also fails, only logged). The match continues with drawings missing.
3. **Images:** presigned URLs are signed locally and still look valid, but S3 answers 403 `ExpiredToken`, so battle sprites and the gallery go blank.

## Scope
- [x] **New keys without a redeploy:** `feat/aws-key-rotation`, i.e. `POST /admin/aws-credentials` on both services plus `npm run aws:keys` (see `Claude outputs/aws-keys/HOW-TO.md`). That covers the runbook below. The items here still matter for the minutes between a lab session expiring and someone running the script.
- [ ] **Fallback for drawings:** if the S3 upload fails, keep the image in the in-memory `ImageStore` and serve it from `GET /images/...` on the game server (the same path as offline dev), logging a warning. The match must never block on AWS. Add a test: S3 raises, then the creature is committed and its `imageUrl` points at `/images/...`.
- [ ] **Match save:** already background and logged. Make the log line say "AWS credentials expired? Paste fresh lab credentials into the Render env group" when the error is `ExpiredToken` / `InvalidClientTokenId` (reuse the hints from `db/src/awsErrors.js`).
- [ ] **REST API:** map expired-credential errors to a 503 `{ error: "Accounts are temporarily unavailable." }` instead of the generic 500, so the web app shows something useful.
- [ ] **Runbook in the README:** before any multi-device test or demo, Start Lab → copy the 3 values → Render env group `sketchmon-shared` → redeploy **both** services → run `npm run db:check` locally with the same values.

## Done when
- [ ] With deliberately wrong AWS keys on a local game server, 4 clients complete a full match with drawings visible (served from `/images`).
- [ ] The runbook is in the README, and whoever runs the demo has done it once.
