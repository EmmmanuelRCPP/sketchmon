# Generate the Android project and build the signed APK against the production servers

**Labels:** release, android, blocker · **Depends on:** 01, backend 02

## Why
`apps/web/android/` doesn't exist in the repo, so `npm run android:setup` has never been run and committed, and no APK can be built from `main`. `VITE_*` values are baked in at build time, so an APK built with the `.env.example` values would try `http://localhost:5000` on the phone itself, which Android also blocks as cleartext.

## Scope
- [ ] `npm run android:setup` (portrait lock, release signing, icons); commit `apps/web/android/` (build output and keystore are already git-ignored).
- [ ] One person runs `node apps/web/scripts/android.mjs keystore` once and puts `sketchmon.jks` + `keystore.properties` in the team password manager.
- [ ] Create `apps/web/.env.production.local` with the same 4 values as Vercel (web 02). `VITE_WEB_URL` matters: without it, the join link falls back to `https://localhost/#/join/…` inside the app.
- [ ] `npm run android:apk` → `apps/web/release/Sketchmon-<version>.apk`; attach it to a GitHub Release.

## Done when
- [ ] On a real phone on **mobile data**: install the APK, log in with an account made on the web, and join a room by code. Haptics fire in battle.
- [ ] Locking the screen for ~5 s mid-lobby, then unlocking, brings the player back to the same seat (see web 06).
