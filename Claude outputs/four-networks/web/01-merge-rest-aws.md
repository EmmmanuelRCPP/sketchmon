# Merge `feat/rest-aws` into `main`

**Labels:** release, blocker · **Depends on:** backend 01 · **Blocks:** 02, 03, 04

## Why
`main` (71fcebe) still logs in through the game server's `/dev/token`, which production runs with `ALLOW_DEV_LOGIN=0`. Any build from `main` (Vercel, APK, EXE) therefore can't log in against the deployed servers. Real login, register, `/api/me` and the real Gallery are on `feat/rest-aws` (aadc92c, already pushed).

## Scope
- [ ] Open the PR (body: `Claude outputs/rest-aws/PR_WEB.md`), get one approval, and merge after backend 01.
- [ ] Before merging, run locally `npm run typecheck` and `npm run build:web`. The PR was only type-checked against stubs.

## Done when
- [ ] `main` has `lib/http.ts` and the `/api/auth/*` login, and `npm run build:web` passes on `main`.
