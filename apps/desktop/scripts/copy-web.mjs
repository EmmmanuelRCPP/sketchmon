// Copies the built web app (apps/web/dist) into ./web, which electron-builder packages
// (spec section 9). Build the web app first: `npm run build -w @sketchmon/web`.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const desktop = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(desktop, '..', 'web', 'dist');
const to = join(desktop, 'web');

if (!existsSync(join(from, 'index.html'))) {
  console.error('[desktop] apps/web/dist/index.html not found. Run `npm run build -w @sketchmon/web` first.');
  process.exit(1);
}
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log('[desktop] copied apps/web/dist -> apps/desktop/web');
