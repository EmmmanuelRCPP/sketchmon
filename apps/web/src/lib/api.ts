// REST calls (spec section 6): the player's gallery and stats from the REST API, with presigned
// S3 image URLs (valid ~1 h). With VITE_USE_MOCK=true the gallery lives in this browser's
// localStorage instead, written by the mock server when a match ends.

import type { GalleryCreature, GalleryStats } from '@sketchmon/shared';
import { useStore } from '../store/useStore';
import { logout } from './auth';
import { USE_MOCK } from './config';
import { ApiError, apiRequest } from './http';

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

export type Gallery = StoredGallery;

/** The logged-in player's creatures (newest first) and stats. A refused token logs out. */
export async function getGallery(userId: string): Promise<Gallery> {
  if (USE_MOCK) return read(userId);
  const token = useStore.getState().auth?.token;
  try {
    const [list, stats] = await Promise.all([
      apiRequest<{ creatures: (Omit<GalleryCreature, 'imageUrl'> & { imageUrl: string | null })[] }>('GET', '/api/gallery', { token }),
      apiRequest<GalleryStats>('GET', '/api/gallery/stats', { token }),
    ]);
    // imageUrl is null only if the server has no bucket configured: show the card without art.
    return { creatures: list.creatures.map((c) => ({ ...c, imageUrl: c.imageUrl ?? '' })), stats };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) logout();
    throw e;
  }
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
