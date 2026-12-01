# REST API: tests and CI job

**Labels:** test, rest-api · **Depends on:** 05, 06

## Scope
- `node --test` with `createApp` + in-memory repositories (no AWS), over a real HTTP listener on port 0 (`fetch`).
- Cases:
  - register: ok, duplicate (case-insensitive), bad username, short password;
  - login: ok, wrong password, unknown user;
  - `/api/me`: no token, bad token, expired token;
  - gallery: order, type filter, bad type, only the caller's own creatures;
  - stats counts;
  - `/health`.
- `.github/workflows/tests.yml`: add a `db` job (Node LTS, `npm ci && npm test` in `db/`) next to the Python job.
