// Turns a creature drawing into a cut-out "sticker" sprite for the battle arena.
//
// A flood fill from the image border clears everything outside the creature (transparent or
// near-white pixels connected to the edge), so this works for new drawings (exported with a
// transparent background) and old or opaque ones alike. Areas enclosed by the outline are
// filled white, so outline drawings stay solid. The result is trimmed to the creature's bounds.
// Results are cached per URL.
//
// Images from S3 need the bucket to send CORS headers for this to work; if the browser refuses
// to read the pixels, the original image is used unchanged.

import { useEffect, useState } from 'react';

export interface Cutout {
  /** Image to show: the cut-out PNG, or the original while processing / on failure. */
  src: string;
  /** True when the drawing has nothing on it (blank canvas from a timeout). */
  empty: boolean;
  /** False until processing has finished, so sprites can stay hidden instead of flashing white. */
  ready: boolean;
}

const cache = new Map<string, Promise<Cutout>>();
const WHITE = 232; // r, g and b all at or above this count as background
const SIZE = 320; // work at a smaller size: fast, and plenty for sprites

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

async function process(url: string): Promise<Cutout> {
  const img = await load(url);
  const w = Math.min(SIZE, img.naturalWidth || SIZE);
  const h = Math.round((w * (img.naturalHeight || SIZE)) / (img.naturalWidth || SIZE));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h); // throws if the image is cross-origin without CORS
  const px = data.data;

  const alphaAt = (i: number) => px[i * 4 + 3]!;
  const isBg = (i: number) => alphaAt(i) < 16 || (px[i * 4]! >= WHITE && px[i * 4 + 1]! >= WHITE && px[i * 4 + 2]! >= WHITE);

  // Flood fill from the border through transparent and near-white pixels: that is the outside.
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const i = stack.pop()!;
    if (seen[i] || !isBg(i)) continue;
    seen[i] = 1;
    const x = i % w;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (i >= w) stack.push(i - w);
    if (i < w * (h - 1)) stack.push(i + w);
  }
  const touchesOutside = (i: number) => {
    const x = i % w;
    return !!((x > 0 && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || (i >= w && seen[i - w]) || (i < w * (h - 1) && seen[i + w]));
  };
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (seen[i]) {
      px[o + 3] = 0; // outside: clear
    } else if (touchesOutside(i)) {
      // Outer edge: keep stroke anti-aliasing; soften leftover white fringe.
      if (px[o]! > 200 && px[o + 1]! > 200 && px[o + 2]! > 200) px[o + 3] = Math.min(px[o + 3]!, 110);
    } else if (px[o + 3]! < 255) {
      // Inside the creature: paint enclosed transparent areas white, like a sticker, so an
      // outline drawing doesn't turn hollow on the arena.
      const a = px[o + 3]! / 255;
      px[o] = Math.round(px[o]! * a + 255 * (1 - a));
      px[o + 1] = Math.round(px[o + 1]! * a + 255 * (1 - a));
      px[o + 2] = Math.round(px[o + 2]! * a + 255 * (1 - a));
      px[o + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);

  // Trim the empty margin, so a small drawing still fills its sprite and stands on the platform.
  let minX = w, minY = h, maxX = -1, maxY = -1, opaque = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (alphaAt(y * w + x) <= 32) continue;
      opaque++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (opaque < 20) return { src: url, empty: true, ready: true };

  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04) + 1;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w, maxX + pad + 1) - sx;
  const sh = Math.min(h, maxY + pad + 1) - sy;
  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  out.getContext('2d')!.putImageData(ctx.getImageData(sx, sy, sw, sh), 0, 0);
  return { src: out.toDataURL('image/png'), empty: false, ready: true };
}

export function cutout(url: string): Promise<Cutout> {
  let p = cache.get(url);
  if (!p) {
    p = process(url).catch(() => ({ src: url, empty: false, ready: true }));
    cache.set(url, p);
  }
  return p;
}

/** React hook: the cut-out version of a drawing (the original until it is ready). */
export function useCutout(url: string): Cutout {
  const [result, setResult] = useState<Cutout>({ src: url, empty: false, ready: false });
  useEffect(() => {
    let alive = true;
    setResult({ src: url, empty: false, ready: false });
    void cutout(url).then((r) => alive && setResult(r));
    return () => {
      alive = false;
    };
  }, [url]);
  return result;
}
