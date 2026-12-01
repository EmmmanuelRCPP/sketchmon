# Sketchmon

Draw creatures from each other's prompts, then battle them. A 4-player party game for **Android, Web and Windows** from one React codebase, with a Node + Socket.IO game server and AWS (DynamoDB + S3) for data.

**The full spec is in [`docs/SPEC.md`](docs/SPEC.md).** Read sections 1–2 before anything else, then the sections for your role. If code and spec disagree, the spec wins until someone updates it.

Deadline: **Tue Dec 1, 2026**. Feature freeze: **Sun Nov 29, 23:59**.

## Repo layout

```
sketchmon/
  docs/SPEC.md              # the source of truth
  packages/shared/          # contract: types, socket events, rules, battle resolver  (Role A)
  apps/server/              # Node + Express + Socket.IO                              (Roles A + D)
    src/game/               #   rooms, state machine, timers, dice                    (A)
    src/auth/ src/http/     #   bcrypt + JWT, REST routes                             (D)
    src/aws/                #   DynamoDB + S3 clients                                 (D)
    src/test/               #   vitest tests                                          (A)
  apps/web/                 # React + Vite app for all 3 platforms                    (Roles B + C + D)
    src/screens/            #   Auth, Home, Lobby, Prompt, Draw (B) · Battle, Results, Gallery (C)
    src/components/         #   DrawingCanvas, DiceRoll (B) · CreatureCard, HpBar, TypeBadge, Timer (C)
    src/lib/                #   api, socket (B) · platform (D)
    src/store/  src/theme/  #   Zustand store (B) · design tokens (C)
    android/                #   created by `npx cap add android`                      (D)
  apps/desktop/             # Electron shell + installer for Windows                  (Role D)
```

Empty folders hold a `.gitkeep`. Delete it when you add the first real file.

## Roles

| Role | Owns | Name |
| --- | --- | --- |
| A: Game server | `packages/shared`, `apps/server/src/game`, battle tests | |
| B: Pre-battle UI | Auth, Home, Lobby, Prompt, Draw, canvas, socket client | |
| C: Battle UI + design | Theme, battle components, Battle, Results, Gallery | |
| D: Data + platforms | AWS, auth + gallery API, Capacitor, Electron, deploys, release builds | |

## Getting started

Requires Node 22 (`nvm use` reads `.nvmrc`).

```bash
git clone <repo-url> && cd sketchmon
npm install
cp apps/server/.env.example apps/server/.env      # ask Role D for real values
cp apps/web/.env.example apps/web/.env.local
npm run build:shared
npm run dev:server     # terminal 1
npm run dev:web        # terminal 2
```

### Play against the real servers

The backend is the repo **SocketGameServerBackend**, with two services (see its README): the game server (`python -m server`, port 5000) and the REST API for accounts and the gallery (`cd db && npm start`, port 3000). Both read that repo's `.env`, which needs the AWS keys. Then:

```bash
npm install                         # picks up socket.io-client
npm run build:shared
cp apps/web/.env.example apps/web/.env.local   # VITE_SERVER_URL=:3000, VITE_SOCKET_URL=:5000, VITE_USE_MOCK=false
npm run dev:web                     # open 4 tabs at http://localhost:5173/ and register test1..test4
```

Login and register go to the REST API (`/api/auth/*`); the token it returns also opens the game socket. After a match, each player's Gallery shows their creatures, with images from S3. The AWS resources are shared with the demo, so test with throwaway accounts.

### Offline preview (no server needed)

Set `VITE_USE_MOCK=true` in `apps/web/.env.local` and the web app runs against a local mock in `apps/web/src/lib/mock/`: you play a full match against 3 bots in one tab, with the real rules from `packages/shared`.

Add `?speed=10` before the `#` (http://localhost:5173/?speed=10#/) to make every timer 10x shorter while testing.

### Game rules shared with the Python server

The server reads the constants in `packages/shared/src/rules.ts` from a JSON copy. After changing `rules.ts`, run `npm run export:rules -w @sketchmon/shared` and copy `packages/shared/contract/rules.json` into the backend repo's `contract/` folder.

The `package.json` files have scripts but almost no dependencies yet. Each role installs what they need into their workspace, using the package lists in the spec:

```bash
# Role A / D (server), spec section 6
npm i -w @sketchmon/server express socket.io cors zod jsonwebtoken bcryptjs uuid \
  @aws-sdk/client-dynamodb @aws-sdk/lib-dynamodb @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
npm i -D -w @sketchmon/server typescript tsx vitest @types/express @types/cors @types/jsonwebtoken @types/bcryptjs

# Role B / C (web), spec section 8
npm i -w @sketchmon/web react react-dom react-router-dom zustand socket.io-client perfect-freehand qrcode.react clsx
npm i -D -w @sketchmon/web vite @vitejs/plugin-react typescript tailwindcss @types/react @types/react-dom

# Role D (Android + Windows), spec section 9
npm i -w @sketchmon/web @capacitor/core @capacitor/android @capacitor/haptics @capacitor/share @capacitor/filesystem @capacitor/app
npm i -D -w @sketchmon/web @capacitor/cli
npm i -D -w @sketchmon/desktop electron electron-builder typescript

# Everyone
npm i -D typescript
```

Commit the updated `package.json` files and `package-lock.json` in the same PR.

### Android and Windows builds

```bash
npm run windows:exe     # -> apps/desktop/release/Sketchmon Setup <version>.exe
npm run android:setup   # once, then:
npm run android:apk     # -> apps/web/release/Sketchmon-<version>.apk
```

Prerequisites, the shared signing key and troubleshooting: [`docs/BUILDING.md`](docs/BUILDING.md).

## Working rules

- Branch off `main` as `feat/<area>-<thing>`, open small PRs, and get one approval. `main` must always build.
- **`packages/shared` is the contract.** Changes there need a PR reviewed by both client and server people.
- Never commit `.env` files, AWS keys, `JWT_SECRET` or the Android keystore (`.gitignore` blocks the usual names).
- Using Claude? Give it `docs/SPEC.md` and your role, and start from the starter prompts in spec section 12.

## Testing 4 players locally

Run both backend services and the web app, then open 4 browser tabs. On web the login token is stored in sessionStorage, so each tab can be a different test user (`test1`–`test4`, registered once).
