// Drawing canvas (spec section 8 "Drawing canvas spec").
// 512x512 logical, CSS-scaled, crisp on high-DPI screens, Pointer Events with pressure,
// pen in 3 sizes, 10 colours, eraser, undo (Ctrl+Z), clear with confirm.
// Strokes live in memory and undo replays them. Smoothing is hand-rolled (no perfect-freehand).
//
// The drawing surface looks white, but the pixels behind the strokes are transparent and the
// eraser really erases. The exported WebP/PNG keeps that alpha, so creatures can stand on the
// battle arena as cut-out sprites instead of white squares.
//
// Layout follows the Gartic Phone draw screen: tools + palette in a column on the left,
// the canvas in the middle, brush sizes under it.

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { LIMITS } from '@sketchmon/shared';

const SIZE = 512;
const COLORS = ['#222222', '#ffffff', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#f06292', '#8d6e63'];
const PEN_SIZES = [4, 10, 22];

type Point = [x: number, y: number, pressure: number];
interface Stroke {
  color: string;
  size: number;
  erase: boolean;
  points: Point[];
}

export interface DrawingCanvasHandle {
  exportImage(): Promise<string>;
  isEmpty(): boolean;
}

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke) {
  const pts = s.points;
  ctx.save();
  ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
  ctx.strokeStyle = s.erase ? '#000' : s.color;
  ctx.fillStyle = s.erase ? '#000' : s.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (pts.length === 1) {
    const [x, y, p] = pts[0]!;
    ctx.beginPath();
    ctx.arc(x, y, (s.size * (0.5 + p)) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  // Midpoint quadratic smoothing, width following pressure per segment.
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1, p1] = pts[i]!;
    const prev = pts[i - 2];
    const startX = prev ? (prev[0] + x0) / 2 : x0;
    const startY = prev ? (prev[1] + y0) / 2 : y0;
    const endX = (x0 + x1) / 2;
    const endY = (y0 + y1) / 2;
    ctx.lineWidth = s.size * (0.5 + p1);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(x0, y0, endX, endY);
    if (i === pts.length - 1) ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

export const DrawingCanvas = forwardRef<DrawingCanvasHandle, { disabled?: boolean }>(function DrawingCanvas(
  { disabled = false },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const [color, setColor] = useState(COLORS[0]!);
  const [size, setSize] = useState(PEN_SIZES[1]!);
  const [eraser, setEraser] = useState(false);
  const [count, setCount] = useState(0); // stroke count, to enable/disable Undo

  const ctx = () => canvasRef.current?.getContext('2d') ?? null;

  const redraw = useCallback(() => {
    const c = ctx();
    if (!c) return;
    c.clearRect(0, 0, SIZE, SIZE);
    for (const s of strokes.current) drawStroke(c, s);
    if (current.current) drawStroke(c, current.current);
  }, []);

  // Backing store scaled by devicePixelRatio for crisp lines; all drawing uses 512x512 units.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    canvas.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }, [redraw]);

  const undo = useCallback(() => {
    strokes.current.pop();
    setCount(strokes.current.length);
    redraw();
  }, [redraw]);

  const clear = () => {
    if (strokes.current.length === 0) return;
    if (!window.confirm('Clear the whole drawing?')) return;
    strokes.current = [];
    setCount(0);
    redraw();
  };

  // Ctrl+Z / Cmd+Z undo on desktop.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !disabled) {
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, disabled]);

  const toPoint = (e: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pressure = e.pointerType === 'mouse' || e.pressure === 0 ? 0.5 : e.pressure;
    return [((e.clientX - rect.left) / rect.width) * SIZE, ((e.clientY - rect.top) / rect.height) * SIZE, pressure];
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    current.current = { color, size: eraser ? size * 2 : size, erase: eraser, points: [toPoint(e)] };
    redraw();
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!current.current) return;
    current.current.points.push(toPoint(e));
    redraw();
  };
  const onUp = () => {
    if (!current.current) return;
    strokes.current.push(current.current);
    current.current = null;
    setCount(strokes.current.length);
    redraw();
  };

  useImperativeHandle(ref, () => ({
    isEmpty: () => strokes.current.length === 0,
    async exportImage() {
      // Export at the logical 512x512 size with a transparent background.
      // WebP 0.8 (PNG if WebP is unsupported), stepping quality down to stay under 400 KB.
      const out = document.createElement('canvas');
      out.width = SIZE;
      out.height = SIZE;
      const o = out.getContext('2d')!;
      for (const s of strokes.current) drawStroke(o, s);
      const bytes = (url: string) => Math.ceil(((url.length - url.indexOf(',') - 1) * 3) / 4);
      let png = '';
      for (const q of [0.8, 0.6, 0.4, 0.2]) {
        const url = out.toDataURL('image/webp', q);
        if (!url.startsWith('data:image/webp')) {
          png = out.toDataURL('image/png');
          break;
        }
        if (bytes(url) <= LIMITS.imageMaxBytes) return url;
      }
      if (png && bytes(png) <= LIMITS.imageMaxBytes) return png;
      // Last resort: a half-size PNG (still transparent) always fits.
      const half = document.createElement('canvas');
      half.width = SIZE / 2;
      half.height = SIZE / 2;
      half.getContext('2d')!.drawImage(out, 0, 0, SIZE / 2, SIZE / 2);
      return half.toDataURL('image/png');
    },
  }));

  const pickColor = (c: string) => {
    setColor(c);
    setEraser(false);
  };

  return (
    <div className="gp-drawing">
      <div className="gp-tools" aria-label="Drawing tools">
        <div className="gp-toolset">
          <button type="button" className="gp-tool" aria-pressed={!eraser} onClick={() => setEraser(false)} title="Pen">
            <span aria-hidden>✏️</span>
            <span className="gp-tool-label">Pen</span>
          </button>
          <button type="button" className="gp-tool" aria-pressed={eraser} onClick={() => setEraser(true)} title="Eraser">
            <span aria-hidden>🧽</span>
            <span className="gp-tool-label">Eraser</span>
          </button>
          <button type="button" className="gp-tool" onClick={undo} disabled={count === 0} title="Undo (Ctrl+Z)">
            <span aria-hidden>↶</span>
            <span className="gp-tool-label">Undo</span>
          </button>
          <button type="button" className="gp-tool" onClick={clear} disabled={count === 0} title="Clear">
            <span aria-hidden>🗑️</span>
            <span className="gp-tool-label">Clear</span>
          </button>
        </div>
        <div className="gp-palette" aria-label="Colours">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className="gp-swatch"
              style={{ background: c }}
              aria-label={`Colour ${c}`}
              aria-pressed={!eraser && color === c}
              onClick={() => pickColor(c)}
            />
          ))}
        </div>
      </div>

      <div className="gp-canvas-col">
        <div className="gp-canvas-wrap">
          <canvas
            ref={canvasRef}
            aria-label="Drawing canvas"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className={eraser ? 'erasing' : undefined}
          />
        </div>
        <div className="gp-sizes" aria-label="Brush size">
          {PEN_SIZES.map((s, i) => (
            <button
              key={s}
              type="button"
              className="gp-size"
              aria-label={['Small', 'Medium', 'Large'][i] + ' brush'}
              aria-pressed={size === s}
              onClick={() => setSize(s)}
            >
              <span className="gp-size-dot" style={{ width: 6 + i * 7, height: 6 + i * 7, background: eraser ? '#bbb' : color }} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});
