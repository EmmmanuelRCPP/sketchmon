# REST API: gallery and stats with presigned image URLs

**Labels:** feature, rest-api · **Depends on:** 05, 09 (for real data) · **Spec:** §6, §7

Response items match `GalleryCreature` in `packages/shared/src/types.ts`:
`{ creatureId, name, type, maxHp, str, spd, prompt, promptAuthor, matchId, ownerWon, createdAt, imageUrl }`.

## Scope
- `src/repositories/dynamoGalleryRepository.js`: `listByOwner(userId, { type })`: `Query` on `ownerId`, `ScanIndexForward: false` (newest first), following `LastEvaluatedKey`; optional type filter.
- `src/storage/imageUrls.js`: `sign(imageKey)` → presigned S3 GET on `S3_BUCKET` (`sketchmon-drawings-heterogeneas`), valid 1 h; `null` if `S3_BUCKET` is unset (with a startup warning).
- `GET /api/gallery?type=rock|paper|scissors` (auth) → `{ creatures: GalleryCreature[] }`; 400 on an unknown type.
- `GET /api/gallery/stats` (auth) → `{ matches, wins, creatures }`: creature count, distinct `matchId`s, distinct `matchId`s where `ownerWon`.
