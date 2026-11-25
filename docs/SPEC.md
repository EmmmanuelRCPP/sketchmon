# Sketchmon — Project Spec & Build Guide

Nov 24, 2026 · @emmanuel

## 1. Overview and decisions

Sketchmon is a 4-player party game: players write creature prompts, draw each other's prompts Gartic Phone-style, then battle their drawings in a simplified Pokémon Showdown free-for-all. It ships on Android, Web and Windows from one React codebase, talks to a Node game server, and stores accounts, creatures and drawings on AWS. Deadline: Dec 1, 2026.

### How we meet the assignment

| Requirement | How Sketchmon meets it |
| --- | --- |
| 3+ platforms | Android (Capacitor APK), Web (public HTTPS URL), Windows (Electron .exe installer) |
| Release builds, installed like a real user | Signed release APK, NSIS installer .exe, production web deploy on Vercel |
| External service | Node + Socket.IO game server (own API) and AWS DynamoDB + S3 |
| 3+ functional screens | Auth, Home, Lobby, Prompt, Draw, Battle, Results, Gallery (8) |
| Shared data and accounts | One account works on every platform; the creature gallery is stored in AWS; players on different platforms play in the same room |
| Platform-specific behaviour | Android: haptics + native share. Web: join link + QR. Windows: save PNGs to disk + keyboard shortcuts |
| One product feel | One codebase, one theme file, layouts adapt by screen size and platform |

### Locked decisions

- Stack: React + Vite + TypeScript frontend, wrapped by Capacitor (Android) and Electron (Windows).
- Backend: Node + Express + Socket.IO, server-authoritative (all dice, timers and damage run on the server).
- Data: AWS DynamoDB (users, creatures, matches) and S3 (drawing images). Auth is our own: bcrypt + JWT on the Node server.
- Hosting: web on Vercel, game server on Render. AWS holds the data only.
- Rules: see section 2. The drawer owns, names, types and rolls their own creatures.

### Confirmed settings

1. Team of 4 people, roles in section 11.
2. HP formula is 19 + d31, so HP is evenly spread from 20 to 50.
3. Each battle turn has a 30-second action timer; on timeout the player auto-attacks a random opponent.
4. Phase timeouts auto-submit: current canvas, name "Unnamed #n", random type, auto-roll.
5. Disconnects get a 15-second reconnect grace period before forfeit.
6. An account is required to play (no guests), so every creature lands in someone's gallery.
7. Switches resolve before attacks within a turn, as in Pokémon.
8. AWS region us-west-1 (N. California).

## 2. Game rules spec

A match runs Lobby → Prompt → Draw round 1 → 2 → 3 → Battle → Results, and every rule below is enforced by the server. The constants live in `packages/shared/src/rules.ts` so the client and server read the same numbers.

### Constants

| Constant | Value |
| --- | --- |
| Players per match | Exactly 4 |
| Room code | 4 letters, no I or O (e.g. `KXRT`) |
| Prompt phase timer | 3:00 |
| Each draw round timer | 3:00 (covers draw + name + type + roll) |
| Battle total timer | 10:00 |
| Battle turn action timer | 0:30 |
| Reconnect grace | 15 s |
| Prompt length | 1–80 characters |
| Creature name length | 1–24 characters |
| HP | 19 + d31 (20–50) |
| Strength (STR) | d20 (1–20) |
| Speed (SPD) | d20 (1–20) |
| Type multiplier | 2.0 strong, 0.5 weak, 1.0 same type |
| Damage randomness | uniform 0.8–1.2 |

### Phases

1. **Lobby.** The host creates a room and gets a code; others join by code or link. Seats 0–3 are given in join order. The host can start only when 4 players are seated.
2. **Prompt (3:00).** Each player writes one creature prompt. On timeout the server picks a random prompt from a built-in list (e.g. "a toaster with wings").
3. **Draw rounds 1–3 (3:00 each).** In round r, the player in seat i draws the prompt written by seat (i + r) mod 4, so everyone draws each other player's prompt once. Within the round the drawer:
   1. Draws on the canvas.
   2. Names the creature and picks a type: Rock, Paper or Scissors.
   3. Presses Roll; the server rolls HP, STR and SPD and the client shows a dice animation.
   4. Submits. The round ends when all 4 have submitted or the timer runs out.
4. **Timeout in a draw round.** The server takes the canvas as-is (blank allowed), names it "Unnamed #n", picks a random type and rolls stats.
5. **Battle (10:00).** Each player has 3 creatures (the 3 they drew). Their round-1 creature starts as active.
6. **Results.** The server shows the winner(s), saves all 12 creatures and the match to AWS, and the host can press Play again. Play again goes back to Prompt with the same 4 players; if fewer than 4 remain, it goes back to Lobby.

### Battle turn resolution

1. Every player still in the game chooses one action within 30 s: **Attack** a target player (the UI shows that player's active creature) or **Switch** to one of their own alive bench creatures. A switch uses up the attack.
2. Players who time out auto-attack a random opponent still in the game.
3. All switches resolve first.
4. Attacks resolve in SPD order, highest first. Ties are broken randomly (shuffle first, then a stable sort by SPD).
5. When an attacker's turn comes:
   - If the attacker's creature was KO'd earlier this turn, it does nothing.
   - If the target player's active creature is already KO'd, or the player is eliminated, the attack **fizzles**.
   - Otherwise it hits the target player's current active creature.
6. **Damage** = max(1, round(attacker STR × type multiplier × random 0.8–1.2)). Rock beats Scissors, Scissors beats Paper, Paper beats Rock.
7. A creature at 0 HP is KO'd. At the end of the turn, a player whose active creature is KO'd automatically sends in their next alive creature in roster order (round 1, 2, 3).
8. A player with all 3 creatures KO'd is **eliminated** and becomes a spectator: they still see the battle but get no actions.
9. The battle ends when only one player has creatures left; that player wins.

### Timer win conditions (battle hits 10:00)

1. The player with the most alive creatures wins.
2. Tie: the most total remaining HP across their alive creatures wins.
3. Still tied: all tied players are co-winners.

### Disconnects and host

- A disconnected player has 15 s to reconnect and resumes exactly where they were.
- After 15 s they **forfeit**: they are removed from the match, their creatures leave the battle, and any of their draw-round work not yet submitted is skipped. Prompts they already wrote are still drawn.
- If only one player is left, the match ends and that player wins.
- If the host leaves, host passes to the lowest occupied seat.

## 3. Architecture and stack

```
[ One React + TypeScript codebase ]
  Android (Capacitor APK)   Web (Vercel HTTPS URL)   Windows (Electron .exe)
            |  Socket.IO (live match) + HTTPS REST (login, gallery)
            v
[ Game server: Node + Express + Socket.IO, hosted on Render ]
  rooms in memory, rules, dice, timers; auth (bcrypt + JWT); gallery API
            |  AWS SDK, IAM user sketchmon-server
            v
[ AWS us-west-1 (data only) ]
  DynamoDB: users, creatures, matches     S3: private bucket of drawings (presigned URLs)
```

The three apps only talk to the game server; the server alone holds AWS credentials and writes to DynamoDB and S3. Clients load drawing images straight from S3 through presigned URLs the server hands them.

| Layer | Choice | Why |
| --- | --- | --- |
| UI | React + Vite + TypeScript, Tailwind, Zustand | One codebase for all 3 platforms keeps them feeling like one product |
| Android | Capacitor | Wraps the same build as a native APK, with plugins for haptics and share |
| Windows | Electron + electron-builder | Real installer .exe; Node access for the native Save dialog |
| Live game + API | Node + Express + Socket.IO | Rooms and auto-reconnect built in; server-authoritative rules prevent cheating and desync |
| Database | AWS DynamoDB | Serverless, always-free allowance, simple key lookups |
| Files | AWS S3 | Private image storage with presigned URLs |
| Hosting | Vercel (web), Render (server) | Free HTTPS, deploys from GitHub on push |

Presentation line: one shared codebase fits a 6-day schedule and gives one product feel; native shells add per-platform features; a dedicated server keeps game state honest; AWS handles persistence.

## 4. Repo structure and conventions

One GitHub monorepo using npm workspaces. The `shared` package is the contract between the client and the server, so a change there needs a PR reviewed by both sides.

```
sketchmon/
  package.json              # npm workspaces: packages/*, apps/*
  tsconfig.base.json
  .env.example              # every env var, no real values
  packages/shared/src/
    types.ts                # RoomState, Creature, BattleAction, BattleEvent…
    events.ts               # socket event names + payload types
    rules.ts                # timers, dice ranges, multipliers, typeChart
    battle.ts               # pure battle resolver (used by server, tested)
  apps/server/src/
    index.ts                # Express + Socket.IO bootstrap
    config.ts               # reads + validates env vars
    auth/jwt.ts  auth/password.ts
    http/auth.routes.ts  http/gallery.routes.ts
    game/roomManager.ts     # Map<code, Room>, create/join/leave
    game/room.ts            # phase state machine + timers
    game/dice.ts            # crypto.randomInt wrappers
    game/view.ts            # builds each player's personalised RoomState
    aws/dynamo.ts  aws/s3.ts
    test/battle.test.ts
  apps/web/
    vite.config.ts          # base: './'
    capacitor.config.ts
    android/                # generated by `npx cap add android`, committed
    src/
      main.tsx  App.tsx     # HashRouter
      lib/api.ts  lib/socket.ts  lib/platform.ts  lib/auth.ts
      store/useStore.ts     # Zustand
      theme/tokens.ts
      screens/              # Auth, Home, Lobby, Prompt, Draw, Battle, Results, Gallery
      components/           # DrawingCanvas, CreatureCard, HpBar, TypeBadge, Timer, DiceRoll, PlayerSeats, JoinQR
  apps/desktop/
    main.ts  preload.ts
    electron-builder.yml
```

### Conventions

- TypeScript `strict: true` everywhere; ESLint + Prettier with default settings.
- Validate every socket payload and HTTP body on the server with `zod`. The client is never trusted.
- Branches: `feat/<area>-<thing>` off `main`, small PRs, one teammate approves. `main` must always build.
- Commits: `feat:`, `fix:`, `chore:` prefixes.
- Secrets only in `.env` files (git-ignored) and the Render and Vercel dashboards. Never commit AWS keys, `JWT_SECRET` or the Android keystore.
- Node LTS on every machine; run `node -v` and agree on one major version on day 1.
- Scripts at the root: `npm run dev` (server + web together), `npm test`, `npm run build`.

## 5. Shared types and socket protocol

Clients send small intent events; after every change the server sends each player a full, personalised `room:state`. With 4 players this costs almost nothing and removes most sync bugs: the client renders whatever the last state says.

### Core types (`packages/shared/src/types.ts`)

```ts
export type CreatureType = 'rock' | 'paper' | 'scissors';
export type Phase = 'lobby' | 'prompt' | 'draw' | 'battle' | 'results';

export interface PlayerPublic {
  userId: string;
  username: string;
  seat: 0 | 1 | 2 | 3;
  isHost: boolean;
  connected: boolean;
  eliminated: boolean;      // battle only
  done: boolean;            // submitted in the current phase/round
}

export interface Creature {
  id: string;
  ownerId: string;          // the drawer
  promptAuthorId: string;
  prompt: string;
  round: 1 | 2 | 3;
  name: string;
  type: CreatureType;
  maxHp: number;
  hp: number;
  str: number;
  spd: number;
  imageUrl: string;         // presigned S3 GET, ~1 h
}

export type BattleAction =
  | { kind: 'attack'; targetPlayerId: string }
  | { kind: 'switch'; creatureId: string };

export type BattleEvent =
  | { kind: 'switch'; playerId: string; fromId: string; toId: string }
  | { kind: 'attack'; attackerId: string; targetId: string; damage: number; multiplier: 0.5 | 1 | 2; ko: boolean }
  | { kind: 'fizzle'; attackerId: string; targetPlayerId: string }
  | { kind: 'autoSend'; playerId: string; creatureId: string }
  | { kind: 'eliminated'; playerId: string };

export interface BattleState {
  turn: number;
  turnEndsAt: number;       // epoch ms
  battleEndsAt: number;     // epoch ms
  active: Record<string, string>;   // playerId -> creatureId
  waitingOn: string[];      // playerIds who have not acted this turn
  lastTurnEvents: BattleEvent[];
}

export interface RoomState {
  code: string;
  phase: Phase;
  round: 0 | 1 | 2 | 3;
  phaseEndsAt: number | null;     // epoch ms, for the countdown
  players: PlayerPublic[];
  me: { userId: string; assignment?: { round: number; prompt: string; rolled?: { hp: number; str: number; spd: number } } };
  creatures: Creature[];          // only those visible to this player
  battle?: BattleState;
  results?: { winnerIds: string[]; endedBy: 'knockout' | 'timer' | 'forfeit' };
}
```

Visibility rule: during Draw, a player only sees their own creatures. All creatures become visible when Battle starts.

### Events (`packages/shared/src/events.ts`)

Client → server events use Socket.IO acknowledgements: the callback returns `{ ok: true, ... }` or `{ ok: false, error: { code, message } }`.

| Event | Direction | Payload | Ack / notes |
| --- | --- | --- | --- |
| `room:create` | C→S | `{}` | `{ ok, code }`; creator becomes host |
| `room:join` | C→S | `{ code }` | errors: `ROOM_NOT_FOUND`, `ROOM_FULL`, `IN_PROGRESS` |
| `room:leave` | C→S | `{}` | counts as an instant forfeit mid-match |
| `game:start` | C→S | `{}` | host only, needs 4 players |
| `prompt:submit` | C→S | `{ text }` | 1–80 characters |
| `creature:roll` | C→S | `{ round }` | once per round; ack returns `{ hp, str, spd }` |
| `drawing:submit` | C→S | `{ round, name, type, image }` | `image` = WebP or PNG data URL, at most 400 KB; roll first |
| `battle:action` | C→S | `{ turn, action: BattleAction }` | one per turn; a wrong `turn` is ignored |
| `game:playAgain` | C→S | `{}` | host only, from Results |
| `room:state` | S→C | `RoomState` | after every change, personalised per player |
| `battle:turn` | S→C | `{ turn, events: BattleEvent[] }` | sent right before `room:state`; drives the animations |
| `error` | S→C | `{ code, message }` | shown as a toast |

### Connection and auth

- The client connects with `io(SOCKET_URL, { auth: { token } })`. The server verifies the JWT in `io.use()` and rejects bad tokens with `UNAUTHORIZED`.
- Sockets are mapped to `userId`, not socket id. A reconnect within 15 s re-attaches the user to their room, and the server immediately re-sends `room:state`.
- Socket.IO `maxHttpBufferSize` is set to 1 MB so drawing uploads fit.

## 6. Backend: Node game server

One Node process does both jobs: Express serves a small REST API for accounts and the gallery, and Socket.IO runs live matches whose rooms are kept in memory. Rooms don't need to survive a restart; only finished matches are written to AWS.

### Packages

`express`, `socket.io`, `cors`, `zod`, `jsonwebtoken`, `bcryptjs`, `uuid`, `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`. Dev: `typescript`, `tsx` (dev runner), `vitest`.

### REST API

All bodies are JSON. Auth header: `Authorization: Bearer <jwt>`.

| Method + path | Auth | Body / query | Returns |
| --- | --- | --- | --- |
| `GET /health` | no | — | `{ ok: true }` (Render health check) |
| `POST /api/auth/register` | no | `{ username, password }` | `{ token, user: { userId, username } }`; 409 if the username is taken |
| `POST /api/auth/login` | no | `{ username, password }` | `{ token, user }`; 401 on a bad login |
| `GET /api/me` | yes | — | `{ userId, username }` |
| `GET /api/gallery` | yes | `?type=rock` (optional) | `{ creatures: GalleryCreature[] }`, newest first, with presigned image URLs |
| `GET /api/gallery/stats` | yes | — | `{ matches, wins, creatures }` for the profile header |

- Usernames are 3–16 characters of `[a-zA-Z0-9_]` and are stored lowercased for uniqueness. Passwords need at least 8 characters and are hashed with bcrypt, cost 10.
- The JWT payload is `{ sub: userId, username }`, signed HS256 with `JWT_SECRET`, expiring in 7 days.
- CORS: `cors({ origin: true })` on both Express and Socket.IO. This is safe because auth uses bearer tokens, not cookies, and it avoids origin problems with Capacitor (`https://localhost`) and Electron (`file://`).

### Room state machine (`game/room.ts`)

1. `lobby` → `prompt` on `game:start`.
2. `prompt` → `draw` (round 1) when all 4 have submitted or the timer fires.
3. `draw` round r → round r + 1 the same way; after round 3 → `battle`.
4. `battle` loops turns until a winner, the 10:00 timer, or forfeits leave one player.
5. `battle` → `results`: save to AWS, without blocking the UI. A failed save is logged; results still show.
6. `results` → `prompt` on `game:playAgain`.

Implementation rules:

- Each room has one `phaseTimer` and, in battle, one `turnTimer` and one `battleTimer` (`setTimeout`). Clear every timer on each transition and when the room closes.
- Send absolute deadlines (`phaseEndsAt`, epoch ms) and let clients count down locally, so there is no per-second traffic.
- Every handler checks phase, round and turn first and ignores stale or duplicate events.
- A room is deleted 5 minutes after its last player leaves.

### Dice and battle (`game/dice.ts`, `shared/battle.ts`)

- Dice: `crypto.randomInt(1, sides + 1)`. HP = `19 + d(31)`, STR = `d(20)`, SPD = `d(20)`.
- The battle resolver is a **pure function**: `resolveTurn(state, actions, rng) → { state, events }`. Pass `rng` in, so tests can use a seeded generator. It implements section 2 exactly.
- Unit tests (vitest) cover at least: type chart, damage bounds (min 1), speed ordering and random ties, switch-before-attack, fizzle on a KO'd target, auto-send, elimination, the timer tiebreaks, and a forfeit mid-battle.

### Drawing upload path

1. The client sends the data URL in `drawing:submit`.
2. The server checks the type (`image/webp` or `image/png`) and size (at most 400 KB), decodes it, and puts it in S3 at `drawings/{matchId}/{creatureId}.webp`.
3. The server stores the key on the creature and gives clients a presigned GET URL.

The client never holds AWS credentials and the bucket stays private.

## 7. Data storage on AWS

All persistent data is on AWS: 3 DynamoDB tables and 1 private S3 bucket, accessed only by the game server through one least-privilege IAM user. Everything is in region `us-west-1`.

### Why these services

- **DynamoDB**: serverless (nothing to run or patch), with no connection pooling to manage. Our access patterns are simple key lookups: a user by username, creatures by owner.
- **S3**: cheap storage for drawings; presigned URLs let clients show images without the bucket being public.
- **Own auth instead of Cognito**: Cognito's hosted UI and redirect flows are awkward inside Capacitor and Electron. bcrypt + JWT in Node is about 60 lines and works the same on all platforms.

### DynamoDB tables (on-demand capacity)

| Table | Partition key | Sort key | Attributes | Used for |
| --- | --- | --- | --- | --- |
| `sketchmon-users` | `username` (S, lowercased) | — | `userId`, `displayName`, `passwordHash`, `createdAt` | Register (conditional put `attribute_not_exists(username)`), login |
| `sketchmon-creatures` | `ownerId` (S) | `sk` (S) = `createdAt#creatureId` | `creatureId`, `name`, `type`, `maxHp`, `str`, `spd`, `prompt`, `promptAuthor`, `imageKey`, `matchId`, `ownerWon` | Gallery: `Query` by owner, `ScanIndexForward: false` |
| `sketchmon-matches` | `matchId` (S) | — | `players` \[{userId, username}\], `winnerIds`, `endedBy`, `startedAt`, `endedAt` | Match history and stats |

- At match end, the server writes 12 creatures + 1 match in one `BatchWriteItem` (limit 25 items) and retries any unprocessed items once.
- `GET /api/gallery/stats` counts by querying the creatures table. At our scale that is fine; no aggregates are needed.

### S3 bucket

- Name: `sketchmon-drawings-<team-suffix>` (bucket names are global). Block Public Access: **on**. Default encryption (SSE-S3): on.
- Keys: `drawings/{matchId}/{creatureId}.webp` (or `.png`), uploaded with the right `ContentType`.
- Reads: the server makes presigned GET URLs that expire in 1 hour, for `room:state` and the gallery API. No bucket CORS is needed, because `<img>` tags don't need it and uploads go through the server.

### IAM

Create the IAM user `sketchmon-server` with programmatic access only and this inline policy. Put its keys in Render's environment variables, never in the repo or the client.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query", "dynamodb:BatchWriteItem"],
      "Resource": [
        "arn:aws:dynamodb:us-west-1:<ACCOUNT_ID>:table/sketchmon-users",
        "arn:aws:dynamodb:us-west-1:<ACCOUNT_ID>:table/sketchmon-creatures",
        "arn:aws:dynamodb:us-west-1:<ACCOUNT_ID>:table/sketchmon-matches"
      ]
    },
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::sketchmon-drawings-<team-suffix>/drawings/*"
    }
  ]
}
```

### Setup checklist (one person, about 30 minutes)

- [ ] Create or choose the AWS account; turn on MFA for the root user; create an admin IAM user for console work.
- [ ] Billing → Budgets: create a $1 monthly budget with an email alert to the team.
- [ ] DynamoDB: create the 3 tables above (on-demand).
- [ ] S3: create the bucket with Block Public Access on.
- [ ] IAM: create `sketchmon-server` with the policy above; save its access keys in the team password manager.
- [ ] Put the values in Render and in each developer's local `apps/server/.env`.
- [ ] Optional: a separate set of `-dev` tables and bucket for local development, so tests don't pollute the demo gallery.

### Cost

We expect $0. New AWS accounts on the Free plan get $100 in credits at sign-up and can earn up to $100 more, and DynamoDB has an always-free allowance of 25 GB of storage. One match stores roughly 12 × 50 KB of images and 13 small items, so thousands of test matches stay far inside these limits. If the team uses an existing AWS account, the Free plan credits don't apply, but the costs are still a few cents.

Sources: [AWS Free Tier FAQs](https://aws.amazon.com/free/faqs/), [AWS Free Tier databases](https://aws.amazon.com/free/database/), [AWS Free Tier credits announcement](https://aws.amazon.com/ar/blogs/aws/aws-free-tier-update-new-customers-can-get-started-and-explore-aws-with-up-to-200-in-credits/).

## 8. Frontend: screens, state and canvas

One React app renders whatever the latest `room:state` says: the current `phase` picks the screen, so there's no client-side game logic beyond animations and the canvas.

### Packages

`react`, `react-dom`, `react-router-dom` (HashRouter), `zustand`, `socket.io-client`, `perfect-freehand` (smooth strokes), `qrcode.react` (lobby QR), `tailwindcss`, `clsx`. Capacitor plugins and Electron are covered in section 9.

### Routes and screens

| Route | Screen | Purpose and key UI |
| --- | --- | --- |
| `#/auth` | Auth | Login / Register tabs; username + password; errors inline |
| `#/` | Home | Create room, join by 4-letter code, go to Gallery, log out |
| `#/join/:code` | (redirect) | Logs in if needed, emits `room:join`, opens the room |
| `#/room/:code` | Room shell | Switches on `phase`: Lobby, Prompt, Draw, Battle or Results |
| — | Lobby | Big room code, QR + copy-link (web), 4 seats, host Start button (enabled at 4) |
| — | Prompt | Textarea (80 chars) + counter, countdown, Submit, then a "waiting for others" seat strip |
| — | Draw | Prompt banner, canvas, tools, then Name + Type picker, then Roll (dice animation → stat card), then Submit |
| — | Battle | Opponents' active creatures as target cards; your active creature + 2 bench cards with Switch; turn and battle timers; scrolling battle log; spectator banner when eliminated |
| — | Results | Winner banner, all 12 creatures grid, Save/Share per creature, host Play again, Leave |
| `#/gallery` | Gallery | Grid of the user's creatures, filter by type, stats header, detail modal with prompt + stats, Save/Share |

Use `HashRouter` so routes work when Electron loads `file://`, and set `base: './'` in `vite.config.ts`.

### Components

| Component | Notes |
| --- | --- |
| `DrawingCanvas` | See the canvas spec below; exposes `exportImage(): Promise<string>` |
| `CreatureCard` | Image, name, `TypeBadge`, `HpBar`, STR/SPD; variants `target`, `active`, `bench`, `gallery`; KO'd = greyscale |
| `HpBar` | Animated width; green > 50%, amber > 20%, red below that |
| `TypeBadge` | Rock / Paper / Scissors icon + label; colour per type from theme tokens |
| `Timer` | Counts down from an epoch-ms deadline; turns red under 10 s |
| `DiceRoll` | \~1 s spin animation, then shows the value the server returned (never rolls locally) |
| `PlayerSeats` | 4 seats with username, host crown, connected dot, done check |
| `JoinQR` | QR code of `https://<web-url>/#/join/CODE` |
| `BattleLog` | Renders `BattleEvent[]` as lines, e.g. "Rocky hits Paperbat for 14 (super effective!)" |

### State (`store/useStore.ts`)

- `auth: { token, user } | null`. On web, store the token in **sessionStorage** so 4 test tabs can log in as 4 users. On Android and Windows use localStorage.
- `room: RoomState | null`, replaced wholesale on every `room:state`.
- `connection: 'connecting' | 'online' | 'reconnecting' | 'offline'`, shown as a small banner.
- `lib/socket.ts` holds one Socket.IO instance. It connects after login with the token and re-emits `room:join` on reconnect. Wrap emits as `emitAck(event, payload): Promise<Ack>`.
- When `battle:turn` arrives, play its events one by one (\~600 ms each) before showing the new `room:state` HP values.

### Drawing canvas spec

- Logical size 512 × 512, CSS-scaled to fit (square, as large as the layout allows), and scaled by `devicePixelRatio` for crisp lines.
- Input: Pointer Events with `setPointerCapture`, `touch-action: none` on the canvas, and `pressure` passed to perfect-freehand (stylus on Android and pen tablets on Windows both work).
- Tools: pen in 3 sizes, 10 colours, eraser, undo (Ctrl+Z on desktop), clear (with confirm). Background is white.
- Keep the strokes in memory; undo replays them all.
- Export with `canvas.toDataURL('image/webp', 0.8)`, falling back to PNG if the result isn't WebP. Keep it under 400 KB; if it's bigger, retry at quality 0.6.

### Look and feel

- One `theme/tokens.ts` with colours, type colours, radii and font, mapped into the Tailwind config. Everything uses tokens.
- Breakpoints: under 768 px is the phone layout (stacked, big touch targets of at least 44 px); 1024 px and up is the desktop layout (battle shows opponents across the top, log in a side panel).
- Respect the Android back button: in a room it asks "Leave match?" (Capacitor `App` plugin `backButton` event).

## 9. Platform shells and platform features

Screens never check the platform themselves; they call `lib/platform.ts`, which picks the right implementation. Each platform gets at least two features the others don't, as approved.

### Feature matrix

| Feature | Android (Capacitor) | Web | Windows (Electron) |
| --- | --- | --- | --- |
| Drawing input | Touch + stylus pressure | Mouse / touch | Mouse + pen-tablet pressure |
| Haptics on hit, KO, win | `@capacitor/haptics` | — | — |
| Share a creature | Native share sheet (`@capacitor/share` + `@capacitor/filesystem` cache file) | Web Share API if available, otherwise download | — |
| Save creature as PNG | — | Browser download | Native Save dialog to any folder |
| Join a room | Type code | **Join link + QR code** | Type code |
| Keyboard shortcuts | — | Ctrl+Z on canvas | **1/2/3 target opponents, Shift+1/2 switch to bench, Enter submit, Ctrl+Z undo** |
| Back navigation | Hardware back → "Leave match?" | Browser back | Window close → "Leave match?" |

### `lib/platform.ts`

```ts
import { Capacitor } from '@capacitor/core';

export type PlatformKind = 'android' | 'web' | 'windows';

export const kind: PlatformKind =
  (window as any).electronAPI ? 'windows'
  : Capacitor.getPlatform() === 'android' ? 'android'
  : 'web';

export interface PlatformApi {
  haptic(kind: 'hit' | 'ko' | 'win'): void;
  shareCreature(c: { name: string; imageUrl: string }): Promise<void>;
  saveCreature(c: { name: string; imageUrl: string }): Promise<void>;
  supportsShortcuts: boolean;
  supportsQrJoin: boolean;
}
// export const platform: PlatformApi = impls[kind];  (one implementation file per platform)
```

### Android shell (Capacitor)

- In `apps/web`: `npm i @capacitor/core @capacitor/android @capacitor/haptics @capacitor/share @capacitor/filesystem @capacitor/app` and `npm i -D @capacitor/cli`.
- `npx cap init Sketchmon com.<team>.sketchmon --web-dir dist`, then `npx cap add android`.
- Lock the app to portrait. App icon and splash screen come from `@capacitor/assets` and one 1024 px icon.
- The server must be HTTPS (Render provides this), or Android blocks the connection.

### Windows shell (Electron)

- `apps/desktop` depends on `electron` and `electron-builder`. `main.ts` creates a 1280 × 800 `BrowserWindow` (min 960 × 640) with `contextIsolation: true`, `nodeIntegration: false` and the preload, then `loadFile` on the built web `index.html`.
- The built web app is copied into `apps/desktop/web/` before packaging; the `electron-builder.yml` `files` list includes it.
- `preload.ts` exposes exactly one thing:

```ts
contextBridge.exposeInMainWorld('electronAPI', {
  saveImage: (url: string, suggestedName: string) => ipcRenderer.invoke('save-image', url, suggestedName),
});
```

- The `save-image` handler in `main.ts` calls `dialog.showSaveDialog` with a PNG filter, downloads the URL with `net.fetch`, and writes the file with `fs.promises.writeFile`.
- Remove the default menu with `Menu.setApplicationMenu(null)`, or keep a minimal File → Quit.

### Web

- The lobby shows a QR code and a Copy link button for `https://<web-url>/#/join/CODE`. Opening it on a phone browser joins directly after login.
- Use the Web Share API (`navigator.share`) where it exists, otherwise download through an `<a download>` link.

## 10. Build, deploy and release

Produce real release builds of all three platforms on day 1 with a placeholder screen. The rest of the week then only updates content, never build plumbing.

### Environment variables

| Variable | Where | Example |
| --- | --- | --- |
| `PORT` | server | `3000` (Render sets it) |
| `JWT_SECRET` | server | 64 random characters |
| `AWS_REGION` | server | `us-west-1` |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | server | keys of `sketchmon-server` |
| `DDB_USERS_TABLE` / `DDB_CREATURES_TABLE` / `DDB_MATCHES_TABLE` | server | `sketchmon-users` … |
| `S3_BUCKET` | server | `sketchmon-drawings-<suffix>` |
| `VITE_SERVER_URL` | web build | `https://sketchmon-server.onrender.com` |
| `VITE_WEB_URL` | web build | `https://sketchmon.vercel.app` (used for join links) |

`VITE_*` values are baked in at build time, so the APK and EXE must be built with the production URLs.

### Game server → Render

1. New Web Service from the GitHub repo, Node runtime.
2. Build command: `npm ci && npm run build -w packages/shared -w apps/server`.
3. Start command: `node apps/server/dist/index.js`. Health check path: `/health`.
4. Add the server env vars above.
5. The free tier sleeps when idle, and the first request after sleep is slow. Open `/health` a few minutes before the demo.

### Web → Vercel

1. Import the repo and set the root directory to `apps/web`. Framework: Vite. Output: `dist`.
2. Set the `VITE_*` env vars. Every push to `main` redeploys, which gives the public HTTPS URL.

### Android → signed release APK

1. Once, create the keystore: `keytool -genkeypair -v -keystore sketchmon.jks -alias sketchmon -keyalg RSA -keysize 2048 -validity 10000`. Keep it and its passwords out of git, in the team password manager.
2. Configure release signing in `android/app/build.gradle` from a git-ignored `android/keystore.properties`.
3. Build: `npm run build -w apps/web`, then in `apps/web`: `npx cap sync android`, then `cd android && ./gradlew assembleRelease`.
4. Output: `android/app/build/outputs/apk/release/app-release.apk`. Install it on a real phone with "Install unknown apps" allowed.

### Windows → installer .exe

1. On a Windows machine: `npm run build -w apps/web`, then `npm run dist -w apps/desktop` (copies the web build, runs `electron-builder --win nsis`).
2. Output: `apps/desktop/release/Sketchmon Setup 1.0.0.exe`. It installs to the Start menu with a desktop shortcut.
3. The installer is unsigned, so Windows SmartScreen will warn. In the demo click "More info → Run anyway", and say so in the presentation.

### Release checklist (Nov 30)

- [ ] All packages at version `1.0.0`.
- [ ] Production server and web deployed from the same `main` commit, tagged `v1.0.0`.
- [ ] APK and EXE built from that tag against production URLs and attached to a GitHub Release.
- [ ] Fresh install tested on a real Android phone and a clean Windows user account.
- [ ] One full 4-player match played across all three platforms at once.
- [ ] Demo accounts created; the gallery has a few creatures in it.

## 11. Team roles, timeline and testing

The work is split into four roles, and the feature freeze is Nov 29 at 23:59. Nov 30 is for bugs, release builds and rehearsal only. Write names next to the roles.

### Roles

| Role | Owns | Name |
| --- | --- | --- |
| A: Game server | `packages/shared` (owner of the contract), room manager, state machine, timers, battle resolver + tests |  |
| B: Pre-battle UI | Auth, Home, Lobby, Prompt, Draw screens, `DrawingCanvas`, `DiceRoll`, socket client |  |
| C: Battle UI + design | Theme tokens, `CreatureCard`/`HpBar`/`TypeBadge`/`Timer`, Battle, Results, Gallery screens |  |
| D: Data + platforms + releases | AWS setup, auth + gallery REST endpoints, S3/Dynamo code, Capacitor + Electron shells, platform features, deploys, release builds |  |

### Day by day

| Day | A: Server | B: Pre-battle UI | C: Battle UI | D: Data + platforms |
| --- | --- | --- | --- | --- |
| Wed Nov 25 | Repo skeleton, shared types + events, `/health`, room create/join | Vite app, routing, Auth + Home screens (mock API) | Theme tokens, component kit with mock data | AWS setup, Render + Vercel deploys, **hello-world APK + EXE built** |
| Thu Nov 26 | Lobby + start, prompt phase, timers, reconnect | Lobby + Prompt screens on a real socket | Battle screen with mock `RoomState` | Register/login endpoints live, token flow, Capacitor plugins wired |
| Fri Nov 27 | Draw rounds, rolls, drawing upload → S3 | Draw screen: canvas, name/type, roll, submit | Battle animations from `BattleEvent[]`, battle log | Match save to DynamoDB, gallery endpoints, Electron save dialog |
| Sat Nov 28 | Battle resolver + tests, turn/battle timers, forfeits | Waiting states, timeouts, error toasts | Wire Battle to the live server; spectator mode | Haptics, share, QR join, keyboard shortcuts |
| Sun Nov 29 | Results, play again, edge cases | Polish, phone layout | Results + Gallery screens | Signed APK + EXE from `main`; test on devices |
| Mon Nov 30 | Bug bash | Bug bash | Bug bash | Release checklist (section 10), tag `v1.0.0` |
| Tue Dec 1 | Present | Present | Present | Present |

Run a 15-minute sync each day: what's merged, what's blocked, and whether anything in `shared` changes.

### Definition of done

- [ ] Merged to `main` through a reviewed PR, and `npm run build` passes.
- [ ] Works against the production server on web, Android and Windows.
- [ ] Handles the timer running out and a player disconnecting.
- [ ] No errors in the browser or Electron console.

### Test plan

- **Local 4-player testing:** run `npm run dev` and open 4 browser tabs. sessionStorage tokens let each tab log in as a different test user (`test1`–`test4`).
- **Server unit tests:** the battle resolver with a seeded RNG (cases listed in section 6). Run `npm test` before every PR touching `shared` or `game/`.
- **Manual scenarios before the freeze:**
  1. A full match where every phase completes normally.
  2. Every player lets every timer run out.
  3. A player closes the app mid-draw and comes back within 15 s.
  4. A player is gone for longer than 15 s mid-battle (forfeit).
  5. The host leaves in the lobby.
  6. The battle reaches 10:00 (temporarily set the timer to 1:00 to test the tiebreaks).
  7. Play again twice in a row.
  8. A cross-platform match: 1 Android, 1 Windows, 2 web.
  9. Gallery shows the new creatures on all three platforms for the same account.

## 12. Working with Claude on this project

Give your Claude this doc as its source of truth, ask it for one module at a time, and make it write tests. The rules below keep four Claude sessions from drifting apart.

### Ground rules

- Start every session by giving Claude this doc (export it as Markdown, or keep it in the shared Claude project) and naming your role and the sections that apply.
- `packages/shared` is the contract. If Claude wants to change a type or an event, stop, open a PR, and tell the team. Never let it quietly redefine a type in your app folder.
- Ask for small pieces: one file or module, with its tests, and run them before moving on.
- When something breaks, paste the exact error, the file, and what you expected. Don't just say "it doesn't work".
- Claude must not invent new endpoints, env vars or table names. Anything new gets added to this doc first.
- Never paste real AWS keys, `JWT_SECRET` or keystore passwords into a chat.

### Starter prompts

| Role | First prompt |
| --- | --- |
| A | "I'm role A on Sketchmon. Using sections 2, 5 and 6 of the attached spec, set up the npm-workspaces monorepo from section 4, write `packages/shared` (types, events, rules), then write `shared/battle.ts` as a pure `resolveTurn(state, actions, rng)` with vitest tests for every rule in section 2." |
| B | "I'm role B on Sketchmon. Using sections 5 and 8, scaffold `apps/web` (Vite + React + TS + Tailwind + HashRouter + Zustand), build the Auth and Home screens against the REST API in section 6, then build `DrawingCanvas` to the canvas spec." |
| C | "I'm role C on Sketchmon. Using sections 5 and 8, create `theme/tokens.ts` and the components `CreatureCard`, `HpBar`, `TypeBadge`, `Timer` and `BattleLog`, then a Battle screen that renders a mock `RoomState` and plays a `BattleEvent[]` sequence." |
| D | "I'm role D on Sketchmon. Using sections 7, 9 and 10, give me step-by-step AWS console setup, then write `apps/server/src/aws/dynamo.ts` and `s3.ts` plus the auth routes, then set up the Capacitor Android project and the Electron shell so both produce release builds." |

### Useful follow-ups

- "Review this file against section N of the spec and list any mismatches."
- "Write the zod schemas for every client→server event in section 5."
- "Generate 4 mock `RoomState` objects, one per phase, for UI work."
- "Give me a step-by-step checklist to produce the signed release APK on my machine."
