// Platform features (spec section 9). Screens call `platform.*` and never check the platform.
// Only the web implementation exists so far.
// TODO (Role D): add Capacitor detection + android impl (haptics, native share) and the
// windows impl (window.electronAPI.saveImage) once those packages are installed.

export type PlatformKind = 'android' | 'web' | 'windows';

declare global {
  interface Window {
    electronAPI?: { saveImage(url: string, suggestedName: string): Promise<void> };
  }
}

export const kind: PlatformKind = typeof window !== 'undefined' && window.electronAPI ? 'windows' : 'web';

export interface PlatformApi {
  haptic(kind: 'hit' | 'ko' | 'win'): void;
  shareCreature(c: { name: string; imageUrl: string }): Promise<void>;
  saveCreature(c: { name: string; imageUrl: string }): Promise<void>;
  supportsShortcuts: boolean;
  supportsQrJoin: boolean;
}

const fileName = (name: string) => `${name.replace(/[^a-z0-9_-]+/gi, '_') || 'sketchmon'}.png`;

function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName(name);
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const web: PlatformApi = {
  haptic() {},
  async shareCreature(c) {
    try {
      const blob = await (await fetch(c.imageUrl)).blob();
      const file = new File([blob], fileName(c.name), { type: blob.type || 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: c.name, text: `Meet ${c.name}, my Sketchmon!` });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // user closed the share sheet
    }
    download(c.imageUrl, c.name);
  },
  async saveCreature(c) {
    if (window.electronAPI) return window.electronAPI.saveImage(c.imageUrl, fileName(c.name));
    download(c.imageUrl, c.name);
  },
  supportsShortcuts: false,
  supportsQrJoin: true,
};

export const platform: PlatformApi = web;
