// Writes contract/rules.json from the built rules (dist/rules.js), so the Python game server
// (SocketGameServerBackend) reads the exact same constants. Run after any change to rules.ts:
//   npm run export:rules -w @sketchmon/shared
// then copy contract/rules.json into the backend repo's contract/ folder.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(here, process.argv[2] ?? '../dist/rules.js');
const out = resolve(here, '../contract/rules.json');

const r = await import(pathToFileURL(source).href);

const rules = {
  $comment: 'Generated from packages/shared/src/rules.ts by scripts/export-rules.mjs. Do not edit by hand.',
  PLAYERS_PER_MATCH: r.PLAYERS_PER_MATCH,
  ROOM_CODE_LENGTH: r.ROOM_CODE_LENGTH,
  ROOM_CODE_ALPHABET: r.ROOM_CODE_ALPHABET,
  TIMERS_MS: r.TIMERS_MS,
  LIMITS: { ...r.LIMITS, usernamePattern: r.LIMITS.usernamePattern.source },
  DRAW_ROUNDS: r.DRAW_ROUNDS,
  STATS: r.STATS,
  DAMAGE: r.DAMAGE,
  BEATS: r.BEATS,
  FALLBACK_PROMPTS: r.FALLBACK_PROMPTS,
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(rules, null, 2) + '\n');
console.log(`Wrote ${out}`);
