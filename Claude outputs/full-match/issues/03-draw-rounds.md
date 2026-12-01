# Draw rounds: assignments, `creature:roll`, `drawing:submit`, timeouts

**Labels:** feature, game-server · **Depends on:** 02 · **Spec:** §2 Phases 3–4, §5, §6 drawing upload path

## Scope
- Rounds 1–3, 3:00 each. In round r, seat i draws the prompt written by seat (i + r) mod 4.
- `me.assignment = { round, prompt, rolled? }` in each player's `room:state` during draw.
- `creature:roll { round }`: server-side dice (`random.SystemRandom`): HP = 19 + d31, STR = d20, SPD = d20. Rolling twice returns the same stats. A wrong round → `WRONG_PHASE`.
- `drawing:submit { round, name, type, image }`: name 1–24, type rock/paper/scissors, roll first (`NOT_ROLLED`), once per round (`ALREADY_SUBMITTED`); `image` must be a `data:image/webp` or `data:image/png` base64 URL of at most 400 KB decoded (`IMAGE_TOO_LARGE`).
- **Image storage for dev:** until the S3 issue (07) lands, decoded images go in an in-memory `ImageStore` served at `GET /images/{matchId}/{creatureId}.{ext}`. `imageUrl` is absolute: `PUBLIC_URL` if set, otherwise built from the drawer's socket handshake (scheme + Host, honouring `X-Forwarded-Proto`). Images are dropped when the room is deleted. This keeps `room:state` small, where inlining 12 × 400 KB data URLs into every state would make it huge.
- Timeout: anyone who hasn't submitted gets a blank white image, "Unnamed #r", a random type and an auto-roll.
- Visibility: during draw a player sees only their own creatures (already in `view.py`).
- After round 3 → battle (issue 04).

## Done when
- [ ] Tests cover the rotation, roll idempotency, every validation error, timeout auto-submit and the image route.
