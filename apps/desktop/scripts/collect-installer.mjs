// Copies the installer electron-builder just made (release/Sketchmon Setup <version>.exe)
// into the repo's build/ folder, next to the Android APK.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const desktop = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(join(desktop, 'package.json'), 'utf8'));
const name = `Sketchmon Setup ${version}.exe`;
const from = join(desktop, 'release', name);
const outDir = join(desktop, '..', '..', 'build');

if (!existsSync(from)) {
  console.error(`[desktop] ${from} not found. Did electron-builder fail?`);
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
copyFileSync(from, join(outDir, name));
console.log(`[desktop] installer ready: build/${name}`);
