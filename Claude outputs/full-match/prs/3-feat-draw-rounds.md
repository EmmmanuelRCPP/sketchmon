**Branch:** `feat/draw-rounds` → `feat/prompt-phase` · Closes issue 03 "Draw rounds"

## Summary
- Rounds 1–3 (3:00 each). Seat i draws the prompt of seat (i + r) mod 4; `me.assignment = { round, prompt, rolled? }`.
- `creature:roll`: HP 19+d31, STR d20, SPD d20, once per round.
- `drawing:submit`: name 1–24, type, roll first, once per round; WebP/PNG data URL ≤ 400 KB decoded, with magic bytes checked.
- **Drawings are kept in memory** (`server/images.py`) and served at `GET /images/{matchId}/{creatureId}.{ext}` until the S3 issue lands. `imageUrl` is absolute: new optional `PUBLIC_URL`, else the socket handshake's scheme + host (honours `X-Forwarded-*`). This keeps `room:state` small. ⚠️ `PUBLIC_URL` is a new env var; please add it to the spec (§10).
- Timeout: blank PNG, "Unnamed #r", random type, auto-roll. After round 3 → battle.

## Test plan
- [x] `tests/test_flow_draw.py`: rotation, rolls, every validation error, timeout, view, the image route. 113 passed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CbZbrFQYXjk9rgAC4JQ2Z2
