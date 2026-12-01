# New Learner Lab keys without a redeploy

Branch `feat/aws-key-rotation` (backend repo, on top of `feat/rest-api-aws`). One commit: 7f2522b.

## 1. Get the branch (once)

From your clone of SocketGameServerBackend, with `feat/rest-api-aws` checked out:

```bash
git fetch "C:\Users\emman\Downloads\sketchmon-repo\sketchmon\Claude outputs\aws-keys\backend-aws-key-rotation.bundle/backend-aws-key-rotation.bundle" feat/aws-key-rotation:feat/aws-key-rotation
git switch feat/aws-key-rotation
git push -u origin feat/aws-key-rotation        # then open the PR with PR_BACKEND.md
```

(Or `git am 0001-aws-key-rotation.patch` on top of `feat/rest-api-aws`.)

## 2. Set it up (once, needs ONE last redeploy)

1. Make a token: `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
2. Render → Env Groups → `sketchmon-shared` → add `ADMIN_TOKEN` = that token → *Save, rebuild and deploy*. This is the last redeploy the keys need.
3. In your local `.env` (backend repo root), add:
   ```
   ADMIN_TOKEN=<the same token>
   ADMIN_URLS=https://<sketchmon-game URL>,https://<sketchmon-api URL>
   ```

## 3. After every *Start Lab*

Learner Lab → *AWS Details* → *AWS CLI: Show* → copy the block, then:

```powershell
cd db
npm run aws:keys -- --clipboard     # or just `npm run aws:keys` and paste
```

You should see:

```
Keys: ASIA…WXYZ + session token
Updated ...\.env (restart local servers to pick it up).
OK   game https://sketchmon-game.onrender.com: now using ASIA…WXYZ, account 1234…
OK   api  https://sketchmon-api.onrender.com: now using ASIA…WXYZ
Done. No redeploy needed. ...
```

| Command | What it does |
| --- | --- |
| `npm run aws:keys -- --status` | Which keys each service is using, and whether they match your `.env` |
| `npm run aws:keys -- --watch` | Leave it running during a demo: checks every 5 min, keeps Render's free tier awake, and resends the keys if a service restarted |
| `npm run aws:keys -- --from-env` | Send the keys already in `.env` |
| `npm run aws:keys -- --url http://localhost:5000 --url http://localhost:3000` | Local servers instead of `ADMIN_URLS` |

## Good to know

- **Keys AWS rejects change nothing.** Each service checks them first and answers `FAIL ... These keys already expired` (or similar), keeping the old ones.
- **Memory only.** A deploy or a restart (including Render's free tier waking up after 15 min idle) goes back to the env group's values. `--status` shows it as "from its Render env vars"; `--watch` fixes it by itself. When you do redeploy, paste the current keys into the env group too.
- **Security.** The route only exists when `ADMIN_TOKEN` is set; it needs the exact token (compared in constant time), never echoes secrets back (key ids are masked), and refuses tokens shorter than 32 characters at startup.
- **Errors that point at the setup:** 401 means `ADMIN_TOKEN` differs between `.env` and Render. 404 means the service has no `ADMIN_TOKEN`, or is still running an older deploy.

## What was tested

- `pytest`: 185 passed, including 22 new tests for the admin route (token, parsing, swap, rejected keys, 404/409/413). `test_aws.py` and the socket tests were skipped here (no boto3 / python-socketio in this sandbox); CI runs them.
- Node: 26 passed (runtime swap, key parsing for Learner Lab, .env, PowerShell, bash and cmd formats, and the in-place `.env` update keeping BOM and CRLF).
- End to end: the real script against the real game-server HTTP app (uvicorn, AWS faked): paste → `.env` updated → keys swapped; rejected keys → FAIL, server untouched; wrong admin token → clear 401 message; `--watch` noticed a server restart and resent the keys within one interval.
- **Not run here:** `db/test/admin.test.js` (needs Express, which couldn't be installed in this sandbox; it's syntax-checked, and CI's `npm ci && npm test` runs it), and a call to real AWS. First real check: `npm run aws:keys -- --status` after deploying.
