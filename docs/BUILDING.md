# Building the Android and Windows apps

Both apps wrap the same web build (`apps/web/dist`), so anything that works in the browser works in them. The platform-specific bits live in `apps/web/src/lib/platform.ts` and `lib/nativeShell.ts` (spec section 9). Until `lib/game.ts` points at the real server, both apps run the offline preview against 3 bots, just like the web app.

All commands run from the repo root on Windows (PowerShell or cmd), with Node 22.

## Once, after pulling this

```bash
npm install            # adds Capacitor + Electron (Electron downloads itself on first launch)
```

Commit the updated `package-lock.json` with your next PR.

## Windows: installer .exe

```bash
npm run windows:start  # optional: try it in a window first
npm run windows:exe    # builds web -> copies it into apps/desktop/web -> electron-builder
```

Output: `build/Sketchmon Setup 0.1.0.exe` (electron-builder works in `apps/desktop/release/`, then the installer is copied to `build/`). Or double-click `scripts/build-windows.cmd`, which logs to `build/logs/build-windows.log`. Run it like a real user: it installs per-user (no admin prompt) with a Start menu entry and a desktop shortcut. It is unsigned, so SmartScreen warns: **More info → Run anyway**.

What's Windows-only:

- **Save** on a creature opens the native Save dialog (PNG). **Share** does the same.
- Shortcuts: `1`/`2`/`3` attack an opponent, `Shift+1`/`Shift+2` switch to a bench creature, `Enter` submits a drawing, `Ctrl+Z` undoes a stroke. Buttons show the keys.
- Closing the window mid-match asks "Leave match?".
- `Ctrl+Shift+I` opens dev tools in the installed app (handy for the "no console errors" check).

## Android: signed release APK

You need **Android Studio Otter (2025.2.1) or newer**: open it once so it installs the Android SDK. Capacitor 8 builds with its bundled JDK 21; the script finds both on its own.

```bash
npm run android:setup                              # once: creates apps/web/android/, portrait lock, release signing, icons
node apps/web/scripts/android.mjs keystore         # once per TEAM (see below)
npm run android:apk                                # every release
```

Output: `build/Sketchmon-0.1.0.apk`. Or double-click `scripts/build-android.cmd`, which runs all three steps and logs to `build/logs/build-android.log`. Copy it to a phone and install it (allow "Install unknown apps" for your file manager).

**The keystore.** `keystore` creates `apps/web/android/sketchmon.jks` and `apps/web/android/keystore.properties` with a random password. Both are git-ignored. Only one person creates it; put **both files** in the team password manager, and everyone else copies them into `apps/web/android/`. If the key is lost, installed copies can't be updated; uninstall and reinstall instead.

**Commit `apps/web/android/`** after `android:setup` (spec section 4). Build output, `local.properties` and the keystore files are already git-ignored.

Debug build without a keystore: `npm run android:debug -w @sketchmon/web` → `build/Sketchmon-0.1.0-debug.apk`.

To run on a plugged-in phone from Android Studio: `npm run android:open -w @sketchmon/web`, then press Run.

What's Android-only:

- Haptics when your creature hits or gets hit (stronger on a KO) and when you win.
- **Share** and **Save** open the native share sheet (Save to device, Drive, Photos, chat apps…).
- Hardware back: mid-match it asks "Leave match?"; elsewhere it goes back, then exits from Home.
- Locked to portrait.

## When the real server is live

`VITE_*` values are baked in at build time, so set `VITE_SERVER_URL` (REST API), `VITE_SOCKET_URL` (game server) and `VITE_WEB_URL` to the production URLs in `apps/web/.env.production.local` before building the APK and EXE. Android only allows HTTPS servers.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `No JDK found` / `No Android SDK found` | Install Android Studio Otter+, open it once, let it install the SDK. Or set `JAVA_HOME` (JDK 21) and `ANDROID_HOME`. |
| `invalid source release: 21` | Gradle is on an older JDK. Unset `JAVA_HOME` (the script then uses Android Studio's) or point it at JDK 21. |
| APK won't install ("App not installed") | It's unsigned (no `keystore.properties`), or a copy signed with a different key is installed. Uninstall the old one. |
| Blank white window in the .exe | `apps/web/dist` was stale or missing. Run `npm run windows:exe` from the root, which rebuilds it. |
| `Cannot find module 'electron/package.json'` | Run `npm install` at the repo root. |
| `npx cap add android` fails on `dist` | Run `npm run build:web` first (`android:setup` from the root does this). |
| Changed `capacitor.config.ts` or added a Capacitor plugin | `npm run android:sync -w @sketchmon/web`. |

## Android toolchain pins (Dec 8)

Newer Android Studio versions bundle **JDK 25**, while Capacitor 8 is tested on AGP 8.13 + JDK 21. These pins make the build work on such machines. Don't undo them:

- `android/gradle/wrapper/gradle-wrapper.properties` uses **Gradle 9.5.1**. Gradle 8.14.3 can't run on JDK 25, and AGP 8.13 breaks on Gradle 9.6+. **Decline** Android Studio's "upgrade Gradle / AGP" prompts for this project.
- `android/settings.gradle` applies the foojay toolchain resolver, so Gradle downloads a JDK 21 for `@capacitor/filesystem` (`jvmToolchain(21)`). `scripts/android.mjs` then runs the whole build on that JDK 21 (order: `JAVA_HOME`, Gradle's JDK 21, Android Studio's JDK).
- `android/app/build.gradle` skips the release "lint vital" pass; `android/gradle.properties` gives Gradle 2 GB of heap.
- The first build needs about **2 GB free** on the drive with `%USERPROFILE%\.gradle`. `scripts/build-android.cmd` warns when there's less.
- `npx cap add android` regenerates these files from Capacitor's template, so never re-add the platform. `cap sync` leaves them alone.

| Error | Cause | Fix |
| --- | --- | --- |
| `...InternalProblems... removed in Gradle 9.6.0` | Gradle upgraded past 9.5 | Set the wrapper back to 9.5.1 |
| `Unsupported class file major version 69` | Gradle 8.x running on JDK 25 | Use Gradle 9.5.1 (above) |
| `Cannot find a Java installation ... languageVersion=21` | No JDK 21 and no toolchain resolver | Keep the foojay plugin in `settings.gradle` |
| `There is not enough space on the disk` | Drive full | Free 2 GB+ (e.g. old `%USERPROFILE%\.gradle\wrapper\dists\gradle-*` folders, `apps/desktop/release/win-unpacked`) |
