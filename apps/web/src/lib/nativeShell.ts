// Platform glue that isn't a screen feature (spec section 9 "Back navigation" + haptics).
// Called once from main.tsx. Screens don't need to know any of this exists.
//
//   android  hardware back: "Leave match?" mid-match, otherwise back/home/exit
//   windows  closing the window mid-match: "Leave match?" (dialog shown by apps/desktop/main.ts)
//   all      haptic('hit' | 'ko' | 'win') from battle playback and results (no-op off Android)

import { App as CapApp } from '@capacitor/app';
import { useStore } from '../store/useStore';
import { isMidMatch, leaveRoom } from './leaveRoom';
import { kind, platform } from './platform';
import { navigate } from './router';

export function initNativeShell() {
  watchHaptics();
  if (kind === 'android') {
    document.documentElement.classList.add('platform-android');
    void CapApp.addListener('backButton', onAndroidBack);
  }
  if (kind === 'windows') {
    document.documentElement.classList.add('platform-windows');
    // Electron turns a cancelled beforeunload into a 'will-prevent-unload' event; main.ts
    // answers it with a native "Leave match?" dialog.
    window.addEventListener('beforeunload', (e) => {
      if (isMidMatch(useStore.getState().room?.phase)) {
        e.preventDefault();
        e.returnValue = false;
      }
    });
  }
}

let backBusy = false;
async function onAndroidBack({ canGoBack }: { canGoBack: boolean }) {
  if (backBusy) return;
  backBusy = true;
  try {
    const room = useStore.getState().room;
    const path = window.location.hash.replace(/^#/, '') || '/';
    if (room && path.startsWith('/room/')) {
      await leaveRoom(isMidMatch(room.phase));
    } else if (path !== '/' && !path.startsWith('/auth')) {
      if (canGoBack) window.history.back();
      else navigate('/', { replace: true });
    } else {
      await CapApp.exitApp();
    }
  } finally {
    backBusy = false;
  }
}

/** Buzz when one of my creatures hits or is hit, harder on a KO, and a success buzz on a win. */
function watchHaptics() {
  let lastSeq = 0;
  let lastPhase = useStore.getState().room?.phase;
  useStore.subscribe(() => {
    const { fx, room } = useStore.getState();
    if (fx && fx.seq !== lastSeq) {
      lastSeq = fx.seq;
      if (fx.kind === 'attack' && room) {
        const me = room.me.userId;
        const owner = (id: string) => room.creatures.find((c) => c.id === id)?.ownerId;
        if (owner(fx.attackerId) === me || owner(fx.targetId) === me) platform.haptic(fx.ko ? 'ko' : 'hit');
      }
    }
    const phase = room?.phase;
    if (phase !== lastPhase) {
      lastPhase = phase;
      if (phase === 'results' && room?.results?.winnerIds.includes(room.me.userId)) platform.haptic('win');
    }
  });
}
