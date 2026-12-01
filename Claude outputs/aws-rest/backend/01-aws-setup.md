# AWS setup: tables, `sketchmon-drawings-heterogeneas` bucket, IAM user

**Labels:** infra, data · **Blocks:** every AWS issue below · **Spec:** §7

One shared set of AWS resources is used for local dev, tests that hit AWS, and the demo (decision of Dec 1). Region **us-west-2**.

> **AWS Academy Learner Lab:** only us-east-1 and us-west-2 are allowed, and IAM users can't be created. Skip the IAM-user steps: both services use the lab's temporary credentials (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` from *AWS Details*), copied again after each lab session.

## Steps
- [ ] Root account MFA on; an admin IAM user for console work; **Billing → Budgets**: $1/month with an email alert to the team.
- [ ] DynamoDB, on-demand capacity:
  | Table | Partition key | Sort key |
  | --- | --- | --- |
  | `sketchmon-users` | `username` (S, lowercased) | — |
  | `sketchmon-creatures` | `ownerId` (S) | `sk` (S) = `createdAt#creatureId` |
  | `sketchmon-matches` | `matchId` (S) | — |
- [ ] S3 bucket **`sketchmon-drawings-heterogeneas`** (region us-west-2): Block Public Access **on**, default encryption SSE-S3, no bucket policy, no CORS.
- [ ] IAM user `sketchmon-server`, programmatic access only, inline policy:
  ```json
  {
    "Version": "2012-10-17",
    "Statement": [
      { "Effect": "Allow",
        "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query", "dynamodb:BatchWriteItem"],
        "Resource": [
          "arn:aws:dynamodb:us-west-2:<ACCOUNT_ID>:table/sketchmon-users",
          "arn:aws:dynamodb:us-west-2:<ACCOUNT_ID>:table/sketchmon-creatures",
          "arn:aws:dynamodb:us-west-2:<ACCOUNT_ID>:table/sketchmon-matches"] },
      { "Effect": "Allow",
        "Action": ["s3:PutObject", "s3:GetObject"],
        "Resource": "arn:aws:s3:::sketchmon-drawings-heterogeneas/drawings/*" }
    ]
  }
  ```
- [ ] Values for `.env` / Render:
  ```
  AWS_REGION=us-west-2
  DDB_USERS_TABLE=sketchmon-users
  DDB_CREATURES_TABLE=sketchmon-creatures
  DDB_MATCHES_TABLE=sketchmon-matches
  S3_BUCKET=sketchmon-drawings-heterogeneas
  AWS_SESSION_TOKEN=<from the lab>
  ```
- [ ] Access keys in the team password manager only; each developer copies them into their local `.env` files (never committed, never pasted in chats).

## Notes
- Shared resources mean dev matches show up in the demo gallery. Use throwaway accounts (`test1`–`test4`) for testing; demo accounts are only used for the demo.
- Automated tests must **not** call AWS: they use in-memory repositories / `botocore` Stubber.
