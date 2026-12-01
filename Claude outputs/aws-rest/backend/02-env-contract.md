# Shared env and JWT contract for both services

**Labels:** docs, data · **Depends on:** 01

The game server (Python, `server/`) and the REST API (Node, `db/`) run as **two services**. They must agree on these names exactly.

| Variable | Game server | REST API | Value |
| --- | --- | --- | --- |
| `JWT_SECRET` | ✅ | ✅ | same 64 random chars on both |
| `AWS_REGION` | ✅ | ✅ | `us-west-2` |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | ✅ | ✅ | keys of `sketchmon-server` |
| `DDB_USERS_TABLE` | — | ✅ | `sketchmon-users` |
| `DDB_CREATURES_TABLE` | ✅ | ✅ | `sketchmon-creatures` |
| `DDB_MATCHES_TABLE` | ✅ | ✅ | `sketchmon-matches` |
| `S3_BUCKET` | ✅ | ✅ | `sketchmon-drawings-heterogeneas` |
| `PORT` | ✅ (5000) | ✅ (3000) | Render sets it |
| `ALLOW_DEV_LOGIN` | ✅ | — | `1` locally, `0` on Render |

JWT: HS256, payload `{ sub: userId, username }`, expires in 7 days. A token minted by either service must verify on the other.

## Done when
- [ ] Root `.env.example` and `db/.env.example` list exactly these names (no real values).
- [ ] README has a "Configuration" table like the one above.
- [ ] The REST code's `IMAGES_BUCKET` is renamed to `S3_BUCKET` everywhere (`db/index.js`, config, warning text).
- [ ] Spec §7 and §10 updated (bucket `sketchmon-drawings-heterogeneas`, two services).
