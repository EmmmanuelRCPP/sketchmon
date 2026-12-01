import type { CapacitorConfig } from '@capacitor/cli';

// Android shell (spec section 9). The APK wraps the same Vite build as the web app (dist/).
// appId is permanent once the APK is installed on a phone: change it before the first release
// build, never after.
const config: CapacitorConfig = {
  appId: 'com.sketchmon.app',
  appName: 'Sketchmon',
  webDir: 'dist',
  android: {
    // The game server must be HTTPS in release builds (spec section 9); no cleartext, no mixed content.
    allowMixedContent: false,
    backgroundColor: '#4a25a8',
  },
};

export default config;
