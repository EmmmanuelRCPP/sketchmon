# Sketchmon

**Draw creatures from each other's prompts, then battle them.** Sketchmon is a 4-player online party game for **Web, Android and Windows**. All three are built from one React codebase. They share accounts and a creature gallery through a backend hosted on **Render**, with data stored on **AWS**, and the web build is served by **Vercel**.

| | |
| --- | --- |
| Play on the web | https://sketchmon-web.vercel.app |
| Android | [`build/Sketchmon-0.1.0.apk`](build/) |
| Windows | [`build/Sketchmon Setup 0.1.0.exe`](build/) |
| Frontend repo (this one) | React + Vite app, Capacitor (Android) and Electron (Windows) shells |
| Backend repo | [LestathRiveraD/SocketGameServerBackend](https://github.com/LestathRiveraD/SocketGameServerBackend): game server + REST API |

---

## 1. App objective

Sketchmon mixes a *Gartic Phone*-style drawing game with a *Pokémon Showdown*-style battle:

1. Four players each write a short creature prompt ("a shy volcano").
2. Over three drawing rounds, every player draws each of the other three players' prompts, names the creature, gives it a type (Rock, Paper or Scissors) and rolls its stats.
3. Everyone then fights a free-for-all battle using the three creatures they drew. The last player with creatures standing wins.
4. All 12 creatures are saved to each owner's **gallery**, which they can open from any device.

The project's goal was to ship one product on **three platforms** as real release builds (a signed APK, an installer `.exe` and a public HTTPS site). They share one account system and one set of data stored on an external cloud service, and each platform also has features that fit it.

## 2. Platforms and stack

### At a glance

| Platform | How it ships | Stack |
| --- | --- | --- |
| **Web** | Static site on Vercel (HTTPS) | React 19 + TypeScript 5.9, built with Vite 7; `socket.io-client` 4.8 |
| **Android** | Signed release APK (sideloaded) | The same web build inside **Capacitor 8** (Android WebView), with the `@capacitor/haptics`, `share`, `filesystem` and `app` plugins; Gradle 9.5.1 + Android Gradle Plugin 8.13 |
| **Windows** | NSIS installer `.exe` (x64) | The same web build inside **Electron 45**, packaged by **electron-builder 26** |
| **Game server** | Render web service `sketchmon-game` | Python 3.12, `python-socketio` 5 (ASGI) on `uvicorn`, `pydantic` for validation, `PyJWT`, `boto3` |
| **REST API** | Render web service `sketchmon-api` | Node 22, Express 5, `zod`, `bcryptjs`, `jsonwebtoken`, AWS SDK v3 |
| **Shared contract** | npm workspace `packages/shared` | TypeScript types, socket event names, game rules and the battle resolver. Rules are exported to `contract/rules.json`, which the Python server reads. |

### Why this stack

- **One React + TypeScript codebase for all three clients.** Writing the UI once means the three apps look and behave the same, and a fix lands everywhere at once. TypeScript, together with the shared `packages/shared` contract, catches client/server mismatches at compile time.
- **Vite** builds fast and outputs a plain static bundle with relative paths (`base: './'`). That bundle loads from a web server (Vercel), from `file://` inside Electron, and from the app's assets inside Capacitor, with no code changes.
- **Capacitor (Android)** wraps that same bundle as a real native APK and adds native plugins, such as haptics, the system share sheet and the hardware back button, which a plain website can't use. Unlike React Native, it needs no second UI codebase.
- **Electron (Windows)** gives a real installer with Start menu and desktop shortcuts. Its Node main process can open the native *Save as…* dialog and write files to disk. It runs the same Chromium engine as the browser, so the game renders the same as on the web.
- **Socket.IO for the live match.** A match is real-time and shared by four people, so the server needs to push updates to every player. Socket.IO provides rooms, acknowledgements and automatic reconnects, and it works over WebSockets in browsers, WebViews and Electron alike. `python-socketio` 5 implements the same protocol version as `socket.io-client` 4.
- **The server is authoritative.** All dice rolls, timers, damage and phase changes run on the game server, never on a client. A modified client can't cheat, and four devices on different platforms can't get out of sync.
- **Python game server.** The backend repo started as a Python socket server (kept in `legacy/` for reference), and the game server grew from it. The battle resolver is a direct port of `packages/shared/src/battle.ts`, and both read the same `rules.json`.
- **A separate Node REST API** handles accounts and the gallery. That is ordinary request/response work, and the AWS SDK v3 for JavaScript handles it well. Keeping it in its own service means logins and gallery browsing don't depend on the game server's load or uptime. Both services sign and verify the same JWTs.
- **Custom auth (bcrypt + JWT) instead of Amazon Cognito.** Cognito's hosted login and redirect flows are awkward inside Capacitor and Electron. Username/password with bcrypt hashing and a 7-day HS256 JWT works the same on all three platforms.
- **DynamoDB + S3 for data.** Both are serverless, with nothing to run or patch. The data needs only simple key lookups (a user by username, creatures by owner), which suits DynamoDB on-demand tables. S3 stores the drawings privately, and clients get time-limited presigned URLs to view them.
- **Render + Vercel for hosting.** Both are free, provide HTTPS (Android release builds only allow HTTPS servers), and deploy automatically from GitHub.

## 3. Core features

### The game

- **Rooms of exactly 4 players.** The host creates a room and gets a 4-letter code (`KXRT`; I and O are left out), and the others join with it. On the web, the lobby also has a **copyable join link** (`…/#/join/KXRT`).
- **Prompt phase (3:00).** Each player writes one prompt of 1–80 characters. If time runs out, the server picks one from a built-in list.
- **3 drawing rounds (3:00 each).** In round *r*, seat *i* draws the prompt written by seat (*i* + *r*) mod 4. The canvas supports pen pressure, undo and smoothing, and drawings are exported as WebP (or PNG), compressed to stay under 400 KB. Each player names the creature (1–24 characters), picks a type and presses **Roll**: the server rolls **HP 20–50**, **STR 1–20** and **SPD 1–20**, and the client plays a dice animation. If time runs out, the current canvas is auto-submitted.
- **Battle (10:00 total, 30 s per turn).** Each player picks **Attack** (choose an opponent) or **Switch** (bring in a bench creature). Switches resolve first, then attacks in SPD order. Damage is `max(1, round(STR × type multiplier × 0.8–1.2))`, where a strong type does ×2 and a weak one ×0.5 (Rock > Scissors > Paper > Rock). A player who doesn't act in time attacks a random opponent. Players whose creatures are all knocked out stay on as spectators. If the 10-minute clock runs out, the player with the most creatures left wins, then the one with the most HP left; any remaining tie means co-winners.
- **Results and Play again.** The 12 creatures and the match are saved to AWS. The host can start another match with the same players.
- **Disconnect handling.** Players get a 15-second grace period to reconnect and pick up where they left off; after that they forfeit. If the host leaves, the next seat becomes host.

### Accounts and gallery

- Register and log in with a username (3–16 letters, digits or `_`) and a password (8+ characters). The same account works on every platform.
- The **Gallery** shows every creature you've drawn, newest first, with a filter by type and stats for matches, wins and creatures. Images load straight from S3.
- Players on different platforms can be in the same room: Android, Windows and browser players play together.

### Platform-specific features

| Feature | Web | Android | Windows |
| --- | --- | --- | --- |
| Joining a room | Code **or copyable join link** | Code | Code |
| Share a creature | Web Share API, else download | **Native share sheet** (Drive, Photos, chat apps…) | Native Save dialog |
| Save a creature as PNG | Browser download | Native share sheet → *Save to device* | **Native Save dialog** to any folder |
| Haptics | — | **Vibration on hit, stronger on KO, and on a win** | — |
| Keyboard shortcuts | `Ctrl+Z` on canvas | — | **`1`/`2`/`3` attack, `Shift+1`/`Shift+2` switch, `Enter` submit, `Ctrl+Z` undo** |
| Leaving mid-match | Browser back | **Hardware back → "Leave match?"** | **Closing the window → "Leave match?"** |
| Orientation / window | Responsive | Locked to portrait | 1280×800 window, min 960×640 |

## 4. How to install or open each build

The finished builds are in the [`build/`](build/) folder. They connect to the production servers on Render.

> **Before playing:** the backend runs on Render's free tier, which sleeps when idle. If nobody has played for a while, the first login can take close to a minute. Opening https://sketchmon-api.onrender.com/health and https://sketchmon-game.onrender.com/health first wakes both services.

### Web

1. Open **https://sketchmon-web.vercel.app** in a recent desktop or mobile browser.
2. Register an account (or log in) and create or join a room.
3. To invite friends, share the room code or the join link from the lobby. Each browser tab can be logged in as a different user, which is handy for testing a 4-player match alone.

### Android: `Sketchmon-0.1.0.apk`

1. Copy `build/Sketchmon-0.1.0.apk` to the phone (USB, Drive, a chat app…).
2. Open it from a file manager. If Android asks, allow **Install unknown apps** for that file manager.
3. Tap **Install**, then open **Sketchmon** from the app drawer.
4. If you get *"App not installed"*, a copy signed with a different key is already on the phone: uninstall it first.

### Windows: `Sketchmon Setup 0.1.0.exe`

1. Run `build/Sketchmon Setup 0.1.0.exe`.
2. The installer isn't code-signed, so Windows SmartScreen will warn. Click **More info → Run anyway**.
3. Pick the install folder (it installs per user, so no admin rights are needed). The installer adds a Start menu entry and a desktop shortcut.
4. Start **Sketchmon**. To remove it, use *Settings → Apps → Installed apps → Sketchmon → Uninstall*.

### Building them yourself

Requires Node 22 (`nvm use` reads `.nvmrc`). The Android build needs Android Studio Otter (2025.2.1) or newer; the Windows build must run on Windows.

```bash
npm install
npm run windows:exe       # -> build/Sketchmon Setup <version>.exe
npm run android:setup     # once
npm run android:apk       # -> build/Sketchmon-<version>.apk  (needs the team keystore, see docs/BUILDING.md)
```

On Windows you can also double-click `scripts/build-windows.cmd` or `scripts/build-android.cmd`; each writes a log to `build/logs/`. The production server URLs are read from `apps/web/.env.production.local` when the app is built. Prerequisites, signing and troubleshooting are covered in [`docs/BUILDING.md`](docs/BUILDING.md).

## 5. Restrictions and requirements

### Android

| | |
| --- | --- |
| OS version | **Android 7.0 (API 24) or newer** (`minSdkVersion 24`); built for Android 16 (`targetSdkVersion 36`) |
| CPU architecture | **Any** (arm64-v8a, armeabi-v7a, x86, x86_64): the APK has no native libraries, only the WebView app |
| Other | An up-to-date *Android System WebView* (updated through the Play Store). **Portrait only.** Sideload only (not on Google Play). Updates must be signed with the same team key. About 3.8 MB. |

### Windows

| | |
| --- | --- |
| OS version | **Windows 10 or 11.** Electron 45 doesn't run on Windows 7, 8 or 8.1. |
| CPU architecture | **64-bit x64 only.** There is no 32-bit build. Windows 11 on ARM may run it through x64 emulation, but that hasn't been tested. |
| Other | The installer is **unsigned**, so SmartScreen warns. It installs per user (no admin). The window needs at least 960×640. About 122 MB. |

### Web

| | |
| --- | --- |
| Browser | A current evergreen browser. Vite 7's default build target is Chrome/Edge 107+, Firefox 104+ and Safari 16+ (iOS 16+). |
| Other | Pen pressure works where the browser reports it through Pointer Events. *Share* uses the Web Share API where available and falls back to a download elsewhere. |

### All platforms and the backend

- **An internet connection is required.** Release builds have no offline mode; the offline bot mode is a development tool only (`VITE_USE_MOCK=true`).
- **An account is required** (no guests), and a match needs **exactly 4 players**.
- Drawings are limited to **400 KB** each, prompts to 80 characters and names to 24.
- **Render free tier:** each service sleeps after being idle and takes close to a minute to wake. It runs as **one instance** that keeps live rooms in memory, so a restart or redeploy ends the matches in progress (accounts and the gallery aren't affected).
- **AWS Academy Learner Lab:** the AWS credentials are temporary and **expire with each lab session (about 4 hours)**. While they're expired, logins, registration and the gallery fail. After each *Start Lab*, run `npm run aws:keys` in the backend's `db/` folder to send fresh keys to both running services without a redeploy (see the backend README). The lab only allows `us-east-1` and `us-west-2`, and it can't create IAM users.
- Dev, test and demo all use **one shared set of AWS resources**, so test matches appear in the real gallery. Use throwaway accounts for testing.

## 6. External services

| Service | What Sketchmon uses it for | Details |
| --- | --- | --- |
| **AWS DynamoDB** (us-west-2, on-demand) | Accounts, creatures, match history | `sketchmon-users` (key `username`: bcrypt hash, userId)<br>`sketchmon-creatures` (key `ownerId` + sort key `sk`: name, type, stats, prompt and its author, image key)<br>`sketchmon-matches` (key `matchId`: players, winners, date)<br>The game server writes 12 creatures and 1 match in a single `BatchWriteItem` at Results. The REST API reads creatures and matches for the gallery and stats, and owns the users table. |
| **AWS S3** (us-west-2) | Drawing images | Private bucket `sketchmon-drawings-heterogeneas` (Block Public Access on, SSE-S3 encryption). Keys look like `drawings/{matchId}/{creatureId}.{webp\|png}`. The game server uploads each drawing *before* accepting the creature. Clients view images through **presigned GET URLs that last 1 hour**. Bucket CORS allows GET/HEAD so the battle sprite cut-out and web sharing can read the image pixels. |
| **AWS Academy Learner Lab** | The AWS account itself | Temporary credentials (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`) shared by both services. Both expose `POST /admin/aws-credentials` (protected by `ADMIN_TOKEN`) so the keys can be replaced in memory: the new keys are checked with STS `GetCallerIdentity` (game) or a DynamoDB `GetItem` (REST) before the clients are swapped. |
| **Render** (free plan, Oregon) | Hosts both backend services | Defined by the Blueprint `render.yaml` in the backend repo:<br>• `sketchmon-game`: Python runtime, `python -m server`, health check `/health`. URL: https://sketchmon-game.onrender.com<br>• `sketchmon-api`: Node runtime, `rootDir: db`, `npm start`, health check `/health`. URL: https://sketchmon-api.onrender.com<br>Both read one env group, `sketchmon-shared` (`JWT_SECRET`, AWS keys and region, table and bucket names, `ADMIN_TOKEN`). Render supplies HTTPS/WSS and `PORT`, and redeploys when `master` changes. |
| **Vercel** | Hosts the web app | Builds `apps/web` (Vite) from this GitHub repo and serves the static bundle over HTTPS at https://sketchmon-web.vercel.app, redeploying on every push. The `VITE_SERVER_URL`, `VITE_SOCKET_URL` and `VITE_WEB_URL` variables point the bundle at the Render services and build the join links. |
| **GitHub + GitHub Actions** | Source control and CI | Both repos are on GitHub. In the backend, `.github/workflows/tests.yml` runs `pytest` (Python 3.12) and the REST API's `node --test` (Node 22) on every push and pull request. Neither suite touches AWS: they use the boto3 Stubber and in-memory fakes. |

The three apps never hold AWS credentials. Only the two Render services talk to DynamoDB and S3. Clients reach AWS directly in one case: loading images through the presigned URLs the services hand out.

## 7. Architecture diagram

```mermaid
flowchart TB
    subgraph CLIENTS["One React + TypeScript codebase · apps/web"]
        WEB["Web<br/>browser"]
        AND["Android APK<br/>Capacitor 8 WebView"]
        WIN["Windows .exe<br/>Electron 45"]
    end

    VERCEL["Vercel<br/>static hosting · HTTPS"]

    subgraph RENDER["Render · free plan · Oregon"]
        GAME["sketchmon-game<br/>Python · python-socketio + uvicorn<br/>rooms, timers, dice, battle (in memory)"]
        API["sketchmon-api<br/>Node · Express 5<br/>register, login, /api/me, gallery, stats"]
    end

    subgraph AWS["AWS · us-west-2 · Learner Lab"]
        USERS[("DynamoDB<br/>sketchmon-users")]
        CREAT[("DynamoDB<br/>sketchmon-creatures")]
        MATCH[("DynamoDB<br/>sketchmon-matches")]
        S3[("S3 · private<br/>sketchmon-drawings-heterogeneas")]
    end

    VERCEL -- "HTML / JS / CSS" --> WEB
    WEB & AND & WIN -- "HTTPS REST + JWT<br/>accounts, gallery" --> API
    WEB & AND & WIN -- "Socket.IO over WSS + JWT<br/>live match" --> GAME
    WEB & AND & WIN -. "HTTPS GET<br/>presigned image URL" .-> S3

    API -- "read / write" --> USERS
    API -- "read" --> CREAT
    API -- "read" --> MATCH
    API -- "presign GET" --> S3
    GAME -- "PutObject drawings" --> S3
    GAME -- "BatchWriteItem at Results" --> CREAT
    GAME -- "BatchWriteItem at Results" --> MATCH
```

### How a match flows through it

1. **Log in.** The client calls `POST /api/auth/login` on `sketchmon-api`. The API checks the bcrypt hash in `sketchmon-users` and returns a 7-day JWT.
2. **Connect.** The client opens a Socket.IO connection to `sketchmon-game` with that JWT. The game server checks it with the shared `JWT_SECRET`, without calling the API.
3. **Play.** Room, prompt, draw and battle events go over the socket. The server validates every action, runs the timers and dice, and sends each player a personalised `room:state` after every change. When a drawing is submitted, the server uploads it to S3 before accepting the creature.
4. **Save.** At Results, the game server writes the 12 creatures and the match to DynamoDB in one batch.
5. **Gallery.** The client calls `GET /api/gallery`. The API reads the player's creatures from DynamoDB and adds a 1-hour presigned S3 URL for each image, which the client then loads straight from S3.

## 8. Repositories and layout

### This repo (frontend, npm workspaces)

```
sketchmon/
  build/                 finished builds: Sketchmon-<version>.apk, Sketchmon Setup <version>.exe
    logs/                logs from the last scripts/build-*.cmd run
  scripts/               build-android.cmd, build-windows.cmd (double-click to build)
  docs/BUILDING.md       how the Android and Windows builds are made, signing, troubleshooting
  packages/shared/       the contract: types, socket events, rules.ts, battle resolver
    contract/rules.json  rules exported for the Python server (npm run export:rules -w @sketchmon/shared)
  apps/web/              React + Vite app used by all 3 platforms
    src/screens/         Auth, Home, Room (Lobby, Prompt, Draw, Battle, Results), Gallery
    src/components/      DrawingCanvas, DiceRoll, CreatureCard, CreatureSprite, HpBar, TypeBadge, Timer, BattleLog
    src/lib/             api (REST), socket + game (Socket.IO), auth, router, platform + nativeShell, mock/ (offline bots)
    src/store/ src/theme/  app state, design tokens and styles
    scripts/android.mjs  Android setup / keystore / APK helper
    android/             Capacitor Android project
  apps/desktop/          Electron main + preload, electron-builder config, icon
```

### Backend repo ([SocketGameServerBackend](https://github.com/LestathRiveraD/SocketGameServerBackend))

```
server/          Python game server: app.py (Socket.IO events), auth.py (JWT), images.py (S3),
                 match_store.py (DynamoDB), aws_credentials.py (key rotation), game/ (rooms, flow, battle)
db/              Node REST API: src/routes (auth, gallery, admin), src/repositories (DynamoDB + in-memory),
                 scripts/ (db:create-tables, s3:cors, db:check, aws:keys)
contract/        rules.json copied from this repo
tests/, db/test/ pytest and node --test suites (no AWS)
render.yaml      Render Blueprint for both services
```

## 9. Running it locally

```bash
# Backend (SocketGameServerBackend): fill in .env from .env.example first
python -m server                 # game server on :5000
cd db && npm install && npm start  # REST API on :3000

# Frontend (this repo)
npm install
cp apps/web/.env.example apps/web/.env.local   # points at localhost:3000 / :5000
npm run build:shared
npm run dev:web                  # http://localhost:5173, open 4 tabs and register test1..test4
```

**No backend?** Set `VITE_USE_MOCK=true` in `apps/web/.env.local` to play a full match against 3 bots in one tab, using the real rules from `packages/shared`. Adding `?speed=10` (`http://localhost:5173/?speed=10#/`) makes every timer 10× shorter.

**Changing the rules:** edit `packages/shared/src/rules.ts`, run `npm run export:rules -w @sketchmon/shared`, and copy `packages/shared/contract/rules.json` into the backend's `contract/` folder.

Never commit `.env` files, AWS keys, `JWT_SECRET` or the Android keystore (`sketchmon.jks`, `keystore.properties`); `.gitignore` already blocks them.
