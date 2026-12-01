// Platform features (spec section 9). Screens call `platform.*` and never check the platform.
// One implementation per platform; `kind` picks which one runs.
//
//   web      browser download, Web Share API, join link (+ QR)
//   android  Capacitor: haptics, native share sheet (image written to the cache dir first)
//   windows  Electron: native Save dialog (window.electronAPI from apps/desktop/preload.ts),
//            keyboard shortcuts

import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';

export type PlatformKind = 'android' | 'web' | 'windows';

declare global {
  interface Window {
    /** Exposed by apps/desktop/preload.ts. Only present inside the Windows app. */
    electronAPI?: {
      saveImage(url: string, suggestedName: string): Promise<{ saved: boolean; path?: string }>;
    };
  }
}

export const kind: PlatformKind =
  typeof window !== 'undefined' && window.electronAPI
    ? 'windows'
    : Capacitor.getPlatform() === 'android'
      ? 'android'
      : 'web';

export interface PlatformApi {
  haptic(kind: 'hit' | 'ko' | 'win'): void;
  shareCreature(c: { name: string; imageUrl: string }): Promise<void>;
  saveCreature(c: { name: string; imageUrl: string }): Promise<void>;
  supportsShortcuts: boolean;
  supportsQrJoin: boolean;
}

const safeName = (name: string) => name.replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '') || 'sketchmon';
const fileName = (name: string) => `${safeName(name)}.png`;
const isCancel = (e: unknown) => /abort|cancel/i.test(`${(e as Error)?.name} ${(e as Error)?.message}`);

// ---- Web --------------------------------------------------------------------------------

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
    download(c.imageUrl, c.name);
  },
  supportsShortcuts: false,
  supportsQrJoin: true,
};

// ---- Android (Capacitor) ----------------------------------------------------------------

/** Image as { base64, ext }. Data URLs are decoded in place; http(s) URLs (S3 presigned) are
 *  fetched natively through CapacitorHttp, which is not subject to the WebView's CORS rules. */
async function imageAsBase64(url: string): Promise<{ data: string; ext: string }> {
  const m = /^data:image\/(\w+);base64,(.*)$/s.exec(url);
  if (m) return { ext: m[1] === 'jpeg' ? 'jpg' : m[1]!, data: m[2]! };
  const res = await CapacitorHttp.get({ url, responseType: 'blob' });
  const type = String(res.headers['Content-Type'] ?? res.headers['content-type'] ?? 'image/png');
  const ext = type.includes('webp') ? 'webp' : type.includes('jpeg') ? 'jpg' : 'png';
  return { data: res.data as string, ext };
}

async function shareNative(c: { name: string; imageUrl: string }) {
  try {
    const img = await imageAsBase64(c.imageUrl);
    const { uri } = await Filesystem.writeFile({
      path: `share/${safeName(c.name)}.${img.ext}`,
      data: img.data,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({ title: c.name, text: `Meet ${c.name}, my Sketchmon!`, files: [uri], dialogTitle: `Share ${c.name}` });
  } catch (e) {
    if (isCancel(e)) return; // user closed the share sheet
    console.error('[platform] share failed', e);
    window.alert("Couldn't share this creature.");
  }
}

const android: PlatformApi = {
  haptic(k) {
    const run =
      k === 'win'
        ? Haptics.notification({ type: NotificationType.Success })
        : Haptics.impact({ style: k === 'ko' ? ImpactStyle.Heavy : ImpactStyle.Medium });
    void run.catch(() => {});
  },
  shareCreature: shareNative,
  // No separate save on Android (spec section 9): the share sheet offers "Save to device",
  // Drive, Photos, etc.
  saveCreature: shareNative,
  supportsShortcuts: false,
  supportsQrJoin: false,
};

// ---- Windows (Electron) -----------------------------------------------------------------

/** Re-encode as PNG in the page (drawings are WebP). Falls back to the original URL if the image
 *  can't be read, e.g. an S3 image without CORS; main.ts then converts what it can. */
async function toPngDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:image/png')) return url;
  try {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) img.crossOrigin = 'anonymous';
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return url;
  }
}

async function saveToDisk(c: { name: string; imageUrl: string }) {
  try {
    await window.electronAPI!.saveImage(await toPngDataUrl(c.imageUrl), fileName(c.name));
  } catch (e) {
    console.error('[platform] save failed', e);
    window.alert("Couldn't save this creature.");
  }
}

const windows: PlatformApi = {
  haptic() {},
  saveCreature: saveToDisk,
  // No share sheet on Windows (spec section 9): Share also opens the Save dialog.
  shareCreature: saveToDisk,
  supportsShortcuts: true,
  supportsQrJoin: false,
};

export const platform: PlatformApi = { web, android, windows }[kind];
