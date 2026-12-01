# Production URLs and the cross-platform end-to-end check

**Labels:** release · **Depends on:** backend issue "Deploy the game server and the REST API on Render", web 01, web 02

## Scope
- Vercel env:
  - `VITE_SERVER_URL` = REST API URL;
  - `VITE_SOCKET_URL` = game server URL;
  - `VITE_WEB_URL`;
  - `VITE_USE_MOCK=false`; `VITE_DEV_LOGIN` unset.
- Rebuild the signed APK and the Windows installer against those URLs.

## Done when
- [ ] Register on the web; log in with the same account on Android and Windows.
- [ ] One 4-player match across the three platforms (1 Android, 1 Windows, 2 web).
- [ ] Each player's gallery shows their 3 new creatures on all three platforms, images load, and the S3 bucket is still private.
