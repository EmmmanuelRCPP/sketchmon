# Game server: save the match and its creatures to DynamoDB at Results

**Labels:** feature, game-server, data · **Depends on:** 08 · **Spec:** §7

Implement `MatchFlow.on_match_end` (today a no-op).

## Scope
- One `BatchWriteItem` (≤ 25 items) in a background task (`asyncio.to_thread`); retry `UnprocessedItems` once. On failure, log it; Results still shows.
- One creatures item per creature (up to 12; forfeited players' unsubmitted rounds have none):
  `ownerId`, `sk = <createdAt ISO>#<creatureId>`, `creatureId`, `name`, `type`, `maxHp`, `str`, `spd`, `prompt`, `promptAuthor` (the prompt author's **username**, as `GalleryCreature` expects), `imageKey`, `matchId`, `ownerWon` (owner in `winnerIds`), `createdAt`.
- One matches item: `matchId`, `players: [{ userId, username }]`, `winnerIds`, `endedBy`, `startedAt`, `endedAt`.
- Record `startedAt` when the match starts (`start_prompt`), not at save time.
- `DDB_CREATURES_TABLE` / `DDB_MATCHES_TABLE` unset → skip the save (log once at startup).

## Done when
- [ ] Stubber tests: item shapes, `ownerWon`, retry of unprocessed items, a failure not breaking Results.
- [ ] Manual: after a real match, `GET /api/gallery` (issue 06) returns the player's 3 creatures with working images.
