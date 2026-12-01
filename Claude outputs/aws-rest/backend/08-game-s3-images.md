# Game server: store drawings in S3 (`sketchmon-drawings-heterogeneas`)

**Labels:** feature, game-server, data · **Depends on:** 01, 02 · **Spec:** §6 "Drawing upload path"

Today drawings live in memory (`server/images.py`, `ImageStore`) and are served at `GET /images/...`.

## Scope
- Add `boto3` to `requirements.txt`. New `server/aws.py` builds clients from the issue 02 vars.
- `S3ImageStore` with the same interface as `ImageStore`:
  - `put`: `PutObject` to `drawings/{matchId}/{creatureId}.{webp|png}` with `ContentType`, run with `asyncio.to_thread` so one upload never stalls other rooms;
  - `url(key)`: presigned GET, 1 h.
  - `drop_match` becomes a no-op: S3 objects are kept for the gallery.
- `drawing:submit`'s handler awaits the upload before acking. If it fails: ack `{ ok: false, error: { code: "INTERNAL", message: "Couldn't save your drawing, try again." } }`, and no creature is created. The round's timeout auto-submit still covers that player.
- Choosing the store: `S3_BUCKET` set → S3; unset → today's in-memory store (CI and offline dev keep working).
- Store the S3 key on the creature (`image_key`) for issue 09.

## Done when
- [ ] `botocore.stub.Stubber` tests: key, content type, presigned URL shape, upload failure → error ack and no creature.
- [ ] Manual: a match with `S3_BUCKET` set shows drawings loaded from `*.s3.us-west-1.amazonaws.com`; the bucket is still not public.
