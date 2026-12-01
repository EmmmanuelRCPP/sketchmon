// REST calls (spec section 6). LOCAL MOCK for now: the gallery lives in this browser's
// localStorage, written by the mock server when a match ends.
// TODO (Role D): replace with fetch(`${import.meta.env.VITE_SERVER_URL}/gallery`) + JWT header.

import type { GalleryCreature, GalleryStats } from '@sketchmon/shared';

const key = (userId: string) => `sketchmon:gallery:${userId}`;
const MAX_SAVED = 30; // drawings are data URLs in the mock, so keep localStorage small

interface StoredGallery {
  creatures: GalleryCreature[];
  stats: GalleryStats;
}

function read(userId: string): StoredGallery {
  try {
    const raw = localStorage.getItem(key(userId));
    if (raw) return JSON.parse(raw) as StoredGallery;
  } catch {
    /* fall through */
  }
  return { creatures: [], stats: { matches: 0, wins: 0, creatures: 0 } };
}

export async function getGallery(userId: string): Promise<StoredGallery> {
  return read(userId);
}

/** Mock only: called by the mock server at Results. The real server saves to DynamoDB + S3. */
export function mockSaveMatch(userId: string, creatures: GalleryCreature[], won: boolean) {
  const g = read(userId);
  g.creatures = [...creatures, ...g.creatures].slice(0, MAX_SAVED);
  g.stats = {
    matches: g.stats.matches + 1,
    wins: g.stats.wins + (won ? 1 : 0),
    creatures: g.stats.creatures + creatures.length,
  };
  try {
    localStorage.setItem(key(userId), JSON.stringify(g));
  } catch {
    // Quota full: keep the stats, drop the oldest drawings.
    g.creatures = g.creatures.slice(0, 6);
    try {
      localStorage.setItem(key(userId), JSON.stringify(g));
    } catch {
      /* give up quietly */
    }
  }
}
