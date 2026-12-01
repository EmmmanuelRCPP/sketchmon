# Save finished matches to S3 + DynamoDB

**Labels:** feature, data (Role D) · **Depends on:** 05 · **Not needed for the dev test**

- Replace the in-memory `ImageStore` with S3 (`drawings/{matchId}/{creatureId}.webp`, private bucket, presigned GET for 1 h).
- At results: one `BatchWriteItem` with 12 creatures + 1 match (retry unprocessed items once), off the event loop; a failed save is logged and the results still show.
- Env vars as in spec §10 (`AWS_*`, `DDB_*_TABLE`, `S3_BUCKET`).
