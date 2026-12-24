import { useEffect, useRef, type CSSProperties } from 'react';
import { cx } from '../../utils/cx';
import './PixelGlow.css';

interface PixelGlowProps {
  src: string;
  alt: string;
  /** Size of one block, in CSS pixels. */
  cell?: number;
  /** How far around the cursor blocks light up, in CSS pixels. */
  radius?: number;
  /** Seconds a block takes to fade once the cursor has left it. Each block varies a little around this. */
  fade?: number;
  /** Strength of the bright halo around the blocks, from 0 (none) to 1. */
  glow?: number;
  loading?: 'eager' | 'lazy';
  className?: string;
}

/** Share of a block's side left open on each edge, so blocks read as separate pixels. */
const GAP = 0.06;
/** While the cursor rests, blocks stay lit this far around it, as a share of `radius`. */
const HOLD = 0.6;
/** Brightness a block gains at full strength. */
const SHINE = 0.42;

/**
 * A picture that breaks into bright, glowing blocks where the cursor passes, then settles back.
 * The blocks sit on a fixed grid over the picture and take the picture's own colours.
 * It draws only while something is lit, and does nothing for visitors who prefer reduced motion.
 * Size the frame from outside (width, height or aspect-ratio); the picture fills it like `object-fit: cover`.
 */
export function PixelGlow({ src, alt, cell = 14, radius = 96, fade = 0.75, glow = 0.8, loading = 'lazy', className }: PixelGlowProps) {
  const frame = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const cellsCanvas = useRef<HTMLCanvasElement>(null);
  const haloCanvas = useRef<HTMLCanvasElement>(null);

  // The drawing reads these without being rebuilt on every render.
  const settings = useRef({ radius, fade });
  settings.current = { radius, fade };

  useEffect(() => {
    const host = frame.current;
    const image = picture.current;
    const canvas = cellsCanvas.current;
    const halo = haloCanvas.current;
    if (!host || !image || !canvas || !halo || typeof ResizeObserver === 'undefined') return undefined;
    const pen = canvas.getContext('2d');
    const haloPen = halo.getContext('2d');
    const mosaic = document.createElement('canvas');
    const mosaicPen = mosaic.getContext('2d');
    if (!pen || !haloPen || !mosaicPen) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    let cols = 0;
    let rows = 0;
    let ratio = 1;
    /** How lit each block is, from 0 to 1. */
    let energy = new Float32Array(0);
    /** Per block: how early it gives way at the edge of the cursor's reach, how long it lingers, where its shimmer starts. */
    let grain = new Float32Array(0);
    let linger = new Float32Array(0);
    let phase = new Float32Array(0);
    let frameId = 0;
    let before = 0;
    let inside = false;
    let at: { x: number; y: number } | null = null;

    /** Sizes the canvases to the frame and shrinks the picture to one pixel per block. */
    const build = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = halo.width = Math.round(width * ratio);
      canvas.height = halo.height = Math.round(height * ratio);
      cols = Math.ceil(width / cell);
      rows = Math.ceil(height / cell);
      energy = new Float32Array(cols * rows);
      grain = Float32Array.from(energy, () => Math.random());
      linger = Float32Array.from(energy, () => 0.65 + Math.random() * 0.7);
      phase = Float32Array.from(energy, () => Math.random() * Math.PI * 2);
      mosaic.width = cols;
      mosaic.height = rows;
      if (!image.naturalWidth) return;
      // The same crop as object-fit: cover, so each block takes the colour of what is under it.
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const sourceWidth = width / scale;
      const sourceHeight = height / scale;
      mosaicPen.imageSmoothingQuality = 'high';
      mosaicPen.drawImage(
        image,
        (image.naturalWidth - sourceWidth) / 2,
        (image.naturalHeight - sourceHeight) / 2,
        sourceWidth,
        sourceHeight,
        0,
        0,
        width / cell,
        height / cell,
      );
    };

    /** Lights the blocks around a point. Strong in the middle; toward the edge only some blocks catch, so no hard circle shows. */
    const stamp = (x: number, y: number, reach: number) => {
      const fromCol = Math.max(0, Math.floor((x - reach) / cell));
      const toCol = Math.min(cols - 1, Math.floor((x + reach) / cell));
      const fromRow = Math.max(0, Math.floor((y - reach) / cell));
      const toRow = Math.min(rows - 1, Math.floor((y + reach) / cell));
      for (let row = fromRow; row <= toRow; row++) {
        for (let col = fromCol; col <= toCol; col++) {
          const near = 1 - Math.hypot((col + 0.5) * cell - x, (row + 0.5) * cell - y) / reach;
          if (near <= 0) continue;
          const strength = near * near * (3 - 2 * near);
          const index = row * cols + col;
          if (strength < grain[index] * 0.8) continue;
          energy[index] = Math.max(energy[index], Math.min(1, strength * 1.3 + 0.2));
        }
      }
    };

    const draw = (now: number) => {
      const seconds = Math.min(0.05, (now - before) / 1000);
      before = now;
      const { radius, fade } = settings.current;
      // A resting cursor keeps its own spot lit; everything it has left fades.
      if (inside && at) stamp(at.x, at.y, radius * HOLD);

      const size = cell * ratio;
      const gap = size * GAP;
      let lit = 0;
      pen.clearRect(0, 0, canvas.width, canvas.height);
      pen.imageSmoothingEnabled = false;
      pen.globalCompositeOperation = 'source-over';
      for (let index = 0; index < energy.length; index++) {
        if (energy[index] <= 0) continue;
        energy[index] = Math.max(0, energy[index] - seconds / (fade * linger[index]));
        if (energy[index] <= 0) continue;
        lit++;
        const col = index % cols;
        const row = (index - col) / cols;
        // Fully a block for the first part of its life, then it thins out.
        pen.globalAlpha = Math.min(1, energy[index] * 1.7);
        pen.drawImage(mosaic, col, row, 1, 1, col * size + gap, row * size + gap, size - gap * 2, size - gap * 2);
      }
      // Brightness on top, shimmering a little, strongest on the freshest blocks.
      pen.globalCompositeOperation = 'lighter';
      pen.fillStyle = '#fff';
      for (let index = 0; index < energy.length; index++) {
        const level = energy[index];
        if (level <= 0) continue;
        const col = index % cols;
        const row = (index - col) / cols;
        pen.globalAlpha = level * level * SHINE * (0.7 + 0.3 * Math.sin(now / 140 + phase[index]));
        pen.fillRect(col * size + gap, row * size + gap, size - gap * 2, size - gap * 2);
      }
      // The halo is the same blocks, blurred and brightened by the CSS.
      haloPen.clearRect(0, 0, halo.width, halo.height);
      haloPen.drawImage(canvas, 0, 0);

      frameId = lit || inside ? requestAnimationFrame(draw) : 0;
    };
    const wake = () => {
      if (frameId) return;
      before = performance.now();
      frameId = requestAnimationFrame(draw);
    };

    const onMove = (event: PointerEvent) => {
      if (reduced.matches || !cols) return;
      const box = host.getBoundingClientRect();
      const next = { x: event.clientX - box.left, y: event.clientY - box.top };
      const { radius } = settings.current;
      // Stamps along the way, so a fast flick leaves an unbroken trail.
      const from = inside && at ? at : next;
      const steps = Math.max(1, Math.ceil(Math.hypot(next.x - from.x, next.y - from.y) / (radius / 3)));
      for (let step = 1; step <= steps; step++) {
        stamp(from.x + ((next.x - from.x) * step) / steps, from.y + ((next.y - from.y) * step) / steps, radius);
      }
      at = next;
      inside = true;
      wake();
    };
    const onLeave = () => {
      inside = false;
      at = null;
    };

    const sizeObserver = new ResizeObserver(build);
    sizeObserver.observe(host);
    image.addEventListener('load', build);
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    host.addEventListener('pointercancel', onLeave);

    return () => {
      cancelAnimationFrame(frameId);
      sizeObserver.disconnect();
      image.removeEventListener('load', build);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointercancel', onLeave);
    };
  }, [cell, src]);

  return (
    <div ref={frame} className={cx('pixel-glow', className)} style={{ '--pixel-glow': glow } as CSSProperties}>
      <img ref={picture} src={src} alt={alt} loading={loading} draggable={false} />
      <canvas ref={haloCanvas} className="pixel-glow__halo" aria-hidden="true" />
      <canvas ref={cellsCanvas} className="pixel-glow__cells" aria-hidden="true" />
    </div>
  );
}
