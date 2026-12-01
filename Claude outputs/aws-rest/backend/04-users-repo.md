# REST API: users repository and table scripts

**Labels:** feature, rest-api · **Depends on:** 03, 01

## Scope
- `src/repositories/dynamoUserRepository.js`:
  - `getByUsername(username)`, with the key lowercased;
  - `create({ username, displayName, passwordHash })`: a conditional `PutItem` with `attribute_not_exists(username)`. A `ConditionalCheckFailedException` becomes a typed `UsernameTakenError`.
  - Item: `username` (lowercased), `userId` (`u_` + uuid), `displayName` (as typed), `passwordHash`, `createdAt` (ISO).
- `src/repositories/memoryUserRepository.js`: the same interface, for tests.
- `scripts/check-connection.js`: `DescribeTable` on all 3 tables plus `HeadBucket`; prints OK / what's missing.
- `scripts/create-tables.js`: creates any of the 3 tables that don't exist yet (on-demand, keys from issue 01). Replaces the missing `create-users-table.js`; update `package.json` scripts.
