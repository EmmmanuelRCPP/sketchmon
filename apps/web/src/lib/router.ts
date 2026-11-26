// Minimal hash router. Hash routes work when Electron loads the app from file:// (spec section 8).
// Routes: #/auth, #/, #/join/:code, #/room/:code, #/gallery

import { useSyncExternalStore } from 'react';

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

const getPath = () => window.location.hash.replace(/^#/, '') || '/';

/** Current path split into segments, e.g. '/room/KXRT' -> ['room', 'KXRT']. */
export function useRoute(): string[] {
  const path = useSyncExternalStore(subscribe, getPath, () => '/');
  return path.split('/').filter(Boolean);
}

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const hash = `#${path}`;
  if (opts.replace) window.location.replace(hash);
  else window.location.hash = hash;
}
