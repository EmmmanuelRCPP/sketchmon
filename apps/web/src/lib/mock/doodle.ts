// Mock only: quick procedural "drawings" for bot players, plus a blank canvas for timeouts.
// Like real drawings, these have a transparent background so they sit on the battle arena.

import type { CreatureType } from '@sketchmon/shared';

const PALETTE: Record<CreatureType, string[]> = {
  rock: ['#8d6e63', '#a1887f', '#6d4c41'],
  paper: ['#64b5f6', '#4fc3f7', '#7986cb'],
  scissors: ['#e57373', '#f06292', '#ff8a65'],
};

function makeCanvas() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  return { c, ctx };
}

function toUrl(c: HTMLCanvasElement) {
  const webp = c.toDataURL('image/webp', 0.8);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
}

export function blankDrawing(): string {
  return toUrl(makeCanvas().c);
}

export function botDoodle(type: CreatureType): string {
  const { c, ctx } = makeCanvas();
  const r = (a: number, b: number) => a + Math.random() * (b - a);
  const colors = PALETTE[type];
  const fill = colors[Math.floor(Math.random() * colors.length)]!;

  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#222';

  // Wobbly body
  const cx = 256, cy = r(260, 300), rad = r(120, 160), n = 14;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = rad * r(0.82, 1.12);
    const x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k * 0.9;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();

  // Legs
  for (const dx of [-60, 60]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, cy + rad * 0.8);
    ctx.lineTo(cx + dx + r(-20, 20), cy + rad * 0.8 + r(40, 70));
    ctx.stroke();
  }

  // Eyes
  const eyeY = cy - r(20, 50), gap = r(35, 60);
  for (const dx of [-gap, gap]) {
    ctx.beginPath();
    ctx.fillStyle = '#fff';
    ctx.arc(cx + dx, eyeY, r(18, 28), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = '#222';
    ctx.arc(cx + dx + r(-6, 6), eyeY + r(-4, 6), 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth
  ctx.beginPath();
  const happy = Math.random() > 0.4;
  ctx.arc(cx, eyeY + 55, r(20, 40), happy ? 0.15 * Math.PI : 1.15 * Math.PI, happy ? 0.85 * Math.PI : 1.85 * Math.PI);
  ctx.stroke();

  // A type hint on top
  ctx.beginPath();
  ctx.fillStyle = '#222';
  if (type === 'rock') {
    ctx.moveTo(cx - 40, cy - rad + 10);
    ctx.lineTo(cx - 10, cy - rad - 40);
    ctx.lineTo(cx + 30, cy - rad + 5);
  } else if (type === 'scissors') {
    ctx.moveTo(cx - 30, cy - rad);
    ctx.lineTo(cx + 25, cy - rad - 55);
    ctx.moveTo(cx + 30, cy - rad);
    ctx.lineTo(cx - 25, cy - rad - 55);
  } else {
    ctx.moveTo(cx - 45, cy - rad - 5);
    ctx.quadraticCurveTo(cx, cy - rad - 60, cx + 45, cy - rad - 5);
  }
  ctx.stroke();

  return toUrl(c);
}
