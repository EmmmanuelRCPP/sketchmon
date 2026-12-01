import { useEffect } from 'react';
import { logout } from './lib/auth';
import { usingMockServer, game } from './lib/game';
import { navigate, useRoute } from './lib/router';
import { useStore } from './store/useStore';
import { AuthScreen, rememberAfterLogin } from './screens/AuthScreen';
import { GalleryScreen } from './screens/GalleryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { RoomScreen } from './screens/RoomScreen';

function TopBar() {
  const user = useStore((s) => s.auth?.user);
  const inRoom = useStore((s) => !!s.room);
  const connection = useStore((s) => s.connection);
  return (
    <>
      <header className="topbar">
        <a className="brand" href="#/">
          Sketch<span>mon</span>
        </a>
        {user && (
          <div className="row" style={{ gap: 12 }}>
            <span className="who">{user.username}</span>
            {!inRoom && (
              <button
                className="btn ghost small"
                onClick={() => {
                  logout();
                  navigate('/auth', { replace: true });
                }}
              >
                Log out
              </button>
            )}
          </div>
        )}
      </header>
      {usingMockServer && <div className="mock-banner">Offline preview: you're playing against 3 bots on this device.</div>}
      {!usingMockServer && user && connection !== 'online' && (
        <div className="mock-banner" role="status">
          {connection === 'connecting'
            ? 'Connecting to the game server…'
            : connection === 'reconnecting'
              ? 'Connection lost. Reconnecting…'
              : 'Disconnected from the game server (this account may have connected from another tab or device). Reload to reconnect.'}
        </div>
      )}
    </>
  );
}

/** #/join/:code — join, then open the room. */
function JoinRedirect({ code }: { code: string }) {
  useEffect(() => {
    const c = code.toUpperCase();
    void game.emitAck('room:join', { code: c }).finally(() => navigate(`/room/${c}`, { replace: true }));
  }, [code]);
  return <main className="page narrow center on-bg muted">Joining {code.toUpperCase()}…</main>;
}

export function App() {
  const authed = useStore((s) => !!s.auth);
  const [first, second] = useRoute();

  // Everything except #/auth needs an account (spec: no guests).
  useEffect(() => {
    if (!authed && first !== 'auth') {
      const path = window.location.hash.replace(/^#/, '') || '/';
      if (path !== '/' && !path.startsWith('/auth')) rememberAfterLogin(path);
      navigate('/auth', { replace: true });
    }
    if (authed && first === 'auth') navigate('/', { replace: true });
  }, [authed, first]);

  let screen;
  if (!authed || first === 'auth') screen = authed ? null : <AuthScreen />;
  else if (first === 'join' && second) screen = <JoinRedirect code={second} />;
  else if (first === 'room' && second) screen = <RoomScreen key={second} code={second.toUpperCase()} />;
  else if (first === 'gallery') screen = <GalleryScreen />;
  else screen = <HomeScreen />;

  return (
    <div className="app">
      <TopBar />
      {screen}
    </div>
  );
}
