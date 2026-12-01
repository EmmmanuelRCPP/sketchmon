import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built app also loads from file:// inside Electron (spec section 8).
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173 },
});
