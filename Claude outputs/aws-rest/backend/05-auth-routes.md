# REST API: register, login, `/api/me`

**Labels:** feature, rest-api · **Depends on:** 04 · **Spec:** §6 REST API

## Scope
- `POST /api/auth/register { username, password }`:
  - username 3–16 characters of `[a-zA-Z0-9_]`; password at least 8 characters, else 400;
  - bcrypt cost 10;
  - 409 `{ error: "That username is taken." }`;
  - 201 `{ token, user: { userId, username } }`.
- `POST /api/auth/login`: 401 `{ error: "Wrong username or password." }` for both an unknown user and a wrong password (same message). 200 `{ token, user }`.
- `src/auth/jwt.js`: sign and verify per issue 02 (HS256, `{ sub, username }`, 7 days).
- `requireAuth` middleware: `Authorization: Bearer <jwt>`; 401 on missing, invalid or expired tokens.
- `GET /api/me` → `{ userId, username }`.
- `user.username` in responses is the display name (as typed at register); lookups use the lowercased key.

## Done when
- [ ] A token from `/api/auth/login` is accepted by the game server's socket connection (same `JWT_SECRET`).
