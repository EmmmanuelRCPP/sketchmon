import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadSavedAuth } from './lib/auth';
import { startGameConnection } from './lib/game';
import { initNativeShell } from './lib/nativeShell';
import './theme/app.css';
import './theme/platform.css';

loadSavedAuth();
startGameConnection();
initNativeShell();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
