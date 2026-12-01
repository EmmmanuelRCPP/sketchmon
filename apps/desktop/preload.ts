// Exposes exactly one thing to the web app (spec section 9). lib/platform.ts detects Windows by
// the presence of window.electronAPI.

import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  saveImage: (url: string, suggestedName: string): Promise<{ saved: boolean; path?: string }> =>
    ipcRenderer.invoke('save-image', url, suggestedName),
});
