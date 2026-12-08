#!/usr/bin/env node
// Android helper for the Capacitor shell (spec sections 9-10). Run from apps/web:
//
//   node scripts/android.mjs setup      create android/ (once), lock portrait, add release signing
//   node scripts/android.mjs keystore   create android/sketchmon.jks + android/keystore.properties
//   node scripts/android.mjs apk        signed release APK  (run `npm run android:apk` instead,
//   node scripts/android.mjs debug      debug APK             which builds + syncs the web app first)
//
// Every step is safe to re-run. Finds Android Studio's bundled JDK and the Android SDK by itself
// when JAVA_HOME / ANDROID_HOME aren't set.

import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID = join(WEB, 'android');
const isWin = process.platform === 'win32';
const KEY_ALIAS = 'sketchmon';

const log = (msg) => console.log(`\x1b[36m[android]\x1b[0m ${msg}`);
function fail(msg) {
  console.error(`\x1b[31m[android]\x1b[0m ${msg}`);
  process.exit(1);
}

function run(cmd, args, opts = {}) {
  log(`> ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, { stdio: 'inherit', shell: isWin, cwd: WEB, ...opts });
  if (res.status !== 0) fail(`"${cmd} ${args.join(' ')}" failed (exit ${res.status ?? res.error?.message}).`);
}

// ---- Toolchain discovery -------------------------------------------------------------------

/** A JDK 21 that Gradle auto-provisioned into <GRADLE_USER_HOME>/jdks (settings.gradle applies the
 *  foojay resolver, so the first build downloads one for @capacitor/filesystem's jvmToolchain(21)).
 *  Capacitor 8 + AGP 8.13 are tested on JDK 21; newer Android Studio versions bundle JDK 25. */
function findGradleJdk21() {
  const root = join(process.env.GRADLE_USER_HOME || join(homedir(), '.gradle'), 'jdks');
  if (!existsSync(root)) return undefined;
  const dirs = [];
  for (const d of readdirSync(root, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const top = join(root, d.name);
    dirs.push(top);
    for (const sub of readdirSync(top, { withFileTypes: true })) if (sub.isDirectory()) dirs.push(join(top, sub.name));
  }
  return dirs.find((dir) => {
    const release = join(dir, 'release');
    return existsSync(join(dir, 'bin', isWin ? 'java.exe' : 'java')) && existsSync(release) &&
      /JAVA_VERSION="21[."]/.test(readFileSync(release, 'utf8'));
  });
}

function findJavaHome() {
  const candidates = [
    process.env.JAVA_HOME,
    findGradleJdk21(),
    // Android Studio's bundled JDK (JetBrains Runtime 21), which Capacitor 8 needs.
    isWin && join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Android', 'Android Studio', 'jbr'),
    isWin && join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Android Studio', 'jbr'),
    process.platform === 'darwin' && '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
    !isWin && '/opt/android-studio/jbr',
    !isWin && join(homedir(), 'android-studio', 'jbr'),
  ].filter(Boolean);
  return candidates.find((p) => existsSync(join(p, 'bin', isWin ? 'java.exe' : 'java')));
}

function findSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    isWin && join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk'),
    process.platform === 'darwin' && join(homedir(), 'Library', 'Android', 'sdk'),
    !isWin && join(homedir(), 'Android', 'Sdk'),
  ].filter(Boolean);
  return candidates.find((p) => existsSync(join(p, 'platforms')) || existsSync(join(p, 'platform-tools')));
}

function toolEnv() {
  const javaHome = findJavaHome();
  if (!javaHome)
    fail('No JDK found. Install Android Studio (Otter 2025.2.1 or newer; it bundles JDK 21), or set JAVA_HOME to a JDK 21.');
  const sdk = findSdk();
  if (!sdk) fail('No Android SDK found. Open Android Studio once and let it install the SDK, or set ANDROID_HOME.');

  // Gradle reads sdk.dir from android/local.properties (git-ignored). Android Studio writes it
  // when you open the project; write it here too so command-line builds work without that step.
  const localProps = join(ANDROID, 'local.properties');
  if (!existsSync(localProps)) {
    writeFileSync(localProps, `sdk.dir=${sdk.replace(/\\/g, '\\\\').replace(/:/g, '\\:')}\n`);
    log(`wrote android/local.properties (sdk.dir=${sdk})`);
  }
  log(`JDK: ${javaHome}`);
  log(`SDK: ${sdk}`);
  const sep = isWin ? ';' : ':';
  return {
    ...process.env,
    JAVA_HOME: javaHome,
    ANDROID_HOME: sdk,
    PATH: `${join(javaHome, 'bin')}${sep}${process.env.PATH ?? process.env.Path ?? ''}`,
  };
}

// ---- setup: create android/ and patch it ---------------------------------------------------

const SIGNING_MARK = '// sketchmon: release signing';

/** Add release signing to android/app/build.gradle, read from the git-ignored android/keystore.properties.
 *  Without that file the release build is simply unsigned, so teammates can still build debug APKs. */
export function patchBuildGradle(src) {
  if (src.includes(SIGNING_MARK)) return src;
  const header = `${SIGNING_MARK} (scripts/android.mjs). Values live in android/keystore.properties, never in git.
def keystorePropertiesFile = rootProject.file("keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystorePropertiesFile.withInputStream { keystoreProperties.load(it) }
}
`;
  const signingConfigs = `    signingConfigs {
        release {
            if (keystorePropertiesFile.exists()) {
                storeFile rootProject.file(keystoreProperties['storeFile'])
                storePassword keystoreProperties['storePassword']
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
            }
        }
    }
`;
  let out = src;
  // Properties loader goes after the plugins / apply lines at the top.
  const applyLine = /^apply plugin: 'com\.android\.application'.*$/m;
  if (applyLine.test(out)) out = out.replace(applyLine, (m) => `${m}\n\n${header}`);
  else out = `${header}\n${out}`;

  const buildTypes = /^(\s*)buildTypes\s*\{/m;
  if (!buildTypes.test(out)) throw new Error('android/app/build.gradle: no buildTypes block found');
  out = out.replace(buildTypes, (m) => `${signingConfigs}${m}`);

  const release = /(buildTypes\s*\{[\s\S]*?\n(\s*)release\s*\{)/;
  if (!release.test(out)) throw new Error('android/app/build.gradle: no buildTypes.release block found');
  out = out.replace(release, (m, _all, indent) => `${m}\n${indent}    if (keystorePropertiesFile.exists()) signingConfig signingConfigs.release`);
  return out;
}

/** Lock the main activity to portrait (spec section 9). */
export function patchManifest(src) {
  if (src.includes('android:screenOrientation')) return src;
  return src.replace(/<activity\b/, '<activity\n            android:screenOrientation="portrait"');
}

function setup() {
  if (!existsSync(join(WEB, 'dist', 'index.html'))) run('npm', ['run', 'build']);
  if (!existsSync(join(ANDROID, 'app', 'build.gradle'))) run('npx', ['cap', 'add', 'android']);
  else log('android/ already exists, skipping `cap add`');

  const gradle = join(ANDROID, 'app', 'build.gradle');
  writeFileSync(gradle, patchBuildGradle(readFileSync(gradle, 'utf8')));
  log('release signing wired into android/app/build.gradle');

  const manifest = join(ANDROID, 'app', 'src', 'main', 'AndroidManifest.xml');
  writeFileSync(manifest, patchManifest(readFileSync(manifest, 'utf8')));
  log('portrait lock set in AndroidManifest.xml');

  const example = join(ANDROID, 'keystore.properties.example');
  writeFileSync(
    example,
    `# Copy to keystore.properties (git-ignored) or run: node scripts/android.mjs keystore
# storeFile is relative to this android/ folder.
storeFile=sketchmon.jks
storePassword=CHANGE_ME
keyAlias=${KEY_ALIAS}
keyPassword=CHANGE_ME
`,
  );

  if (existsSync(join(WEB, 'assets', 'logo.png'))) {
    log('generating launcher icons + splash from assets/logo.png');
    spawnSync('npm', ['run', 'android:icons'], { stdio: 'inherit', shell: isWin, cwd: WEB });
  }
  run('npx', ['cap', 'sync', 'android']);
  log('done. Next: `node scripts/android.mjs keystore` (once per team), then `npm run android:apk`.');
}

// ---- keystore: create the release key once -------------------------------------------------

function keystore() {
  if (!existsSync(ANDROID)) fail('Run `node scripts/android.mjs setup` first.');
  const props = join(ANDROID, 'keystore.properties');
  const jks = join(ANDROID, 'sketchmon.jks');
  if (existsSync(props) || existsSync(jks))
    fail('android/keystore.properties or android/sketchmon.jks already exists. Delete both to make a new key (old APKs then cannot be updated in place).');

  const env = toolEnv();
  const password = randomBytes(18).toString('base64url');
  execFileSync(
    join(env.JAVA_HOME, 'bin', isWin ? 'keytool.exe' : 'keytool'),
    ['-genkeypair', '-v', '-keystore', jks, '-alias', KEY_ALIAS, '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
      '-storepass', password, '-keypass', password, '-dname', 'CN=Sketchmon, O=Sketchmon Team, C=US'],
    { stdio: 'inherit', env },
  );
  writeFileSync(props, `storeFile=sketchmon.jks\nstorePassword=${password}\nkeyAlias=${KEY_ALIAS}\nkeyPassword=${password}\n`);
  log('created android/sketchmon.jks and android/keystore.properties (both git-ignored).');
  log('Put BOTH files in the team password manager now. Losing them means the installed app can never be updated.');
}

// ---- apk / debug ---------------------------------------------------------------------------

function gradle(task) {
  if (!existsSync(join(ANDROID, 'app', 'build.gradle'))) fail('No android/ project yet. Run `npm run android:setup` first.');
  const env = toolEnv();
  const gradlew = isWin ? 'gradlew.bat' : './gradlew';
  run(gradlew, [task, '--console=plain'], { cwd: ANDROID, env });
}

function apk(release) {
  if (release && !existsSync(join(ANDROID, 'keystore.properties')))
    fail('No android/keystore.properties, so the APK would be unsigned and phones refuse to install it.\n' +
      '  Create the key once with `node scripts/android.mjs keystore` (or copy the team\'s keystore files in).');
  gradle(release ? 'assembleRelease' : 'assembleDebug');

  const type = release ? 'release' : 'debug';
  const built = join(ANDROID, 'app', 'build', 'outputs', 'apk', type, `app-${type}.apk`);
  if (!existsSync(built)) fail(`Build finished but ${built} is missing.`);
  const version = JSON.parse(readFileSync(join(WEB, 'package.json'), 'utf8')).version;
  const outDir = join(WEB, '..', '..', 'build');
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, `Sketchmon-${version}${release ? '' : '-debug'}.apk`);
  copyFileSync(built, out);
  log(`APK ready: ${out}`);
}

const cmd = process.argv[2];
if (cmd === 'setup') setup();
else if (cmd === 'keystore') keystore();
else if (cmd === 'apk') apk(true);
else if (cmd === 'debug') apk(false);
else if (cmd !== '--test') fail('Usage: node scripts/android.mjs <setup | keystore | apk | debug>');
