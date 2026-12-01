# Log in through the REST API instead of `/dev/token`

**Labels:** feature, web · **Depends on:** backend issue "REST API: register, login, `/api/me`"

## Scope
- `lib/auth.ts`: `serverAuthRequest(mode, username, password)` → `POST ${SERVER_URL}/api/auth/{login|register}`. Shows the `{ error }` message from the response; handles 409 and 401.
- Keep the `/dev/token` path only when a new build flag `VITE_DEV_LOGIN=true` is set (local 4-tab testing without the REST API). Add it to `apps/web/.env.example` and the spec.
- On app start with a saved token, call `GET /api/me`; a 401 logs the user out.
