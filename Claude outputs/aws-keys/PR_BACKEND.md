**Branch:** `feat/aws-key-rotation` → `master` (stacked on `feat/rest-api-aws`; merge that first)

Addresses part of "Keep matches playable when the Learner Lab credentials expire": fresh lab keys reach the running services without a redeploy.

## Summary
- **`POST /admin/aws-credentials`** on the game server and the REST API, only when `ADMIN_TOKEN` is set (Bearer, constant-time compare, 32+ chars). New keys are checked against AWS first (game: STS `GetCallerIdentity`; REST: `GetItem` on the users table, the call login makes), then the S3/DynamoDB clients are swapped. Keys AWS rejects change nothing and come back as 400 with a hint. `GET` shows the keys in use (masked), `source: env|admin` and a fingerprint.
- **`npm run aws:keys`** (`db/scripts/rotate-aws-keys.js`, no dependencies): paste the Learner Lab "AWS CLI" block (or `--clipboard`, `--file`, `--from-env`). It updates the `AWS_*` lines in `.env` in place (keeping BOM, UTF-16 and CRLF), wakes each service in `ADMIN_URLS`, sends the keys, and prints one OK/FAIL line per service. `--status` shows what each service uses; `--watch` keeps the free tier awake and resends after a restart.
- REST API: repositories and the image signer go through `awsRuntime`, which always uses the current clients.
- `ADMIN_TOKEN` in `render.yaml` and `.env.example`; README section "New lab keys without a redeploy".

The keys live in memory only; a deploy or restart reverts to the env group (documented, and `--watch` handles it).

## Test plan
- [x] `pytest`: 185 passed (22 new in `tests/test_aws_credentials.py`).
- [x] `node --test` for `awsCredentials`, `rotateAwsKeys`, `env`: 26 passed.
- [x] End to end: script against the game server's HTTP app under uvicorn with faked AWS (rotation, rejection, wrong token, `--watch` after a restart).
- [ ] CI: `db/test/admin.test.js` (needs Express; not installable in the sandbox).
- [ ] After deploy: set `ADMIN_TOKEN` in the env group, `npm run aws:keys -- --clipboard` with real lab keys, then `--status` shows both services on the new keys; log in and play a match.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrFQYXjk9rgAC4JQ2Z2
