import { useEffect, useRef, type ReactNode } from 'react';
import './VaporText.css';

interface VaporTextProps {
  /** Any inline text. It stays real text: selectable, translated and read as usual. */
  children: ReactNode;
  /** Seconds the vapour drifts before it flows back into the words. */
  restoreAfter?: number;
  /** Leaves the words alone, while something else moves them */
  paused?: boolean;
}

const SPRING = 120; // pull back home
const DAMPING = 20; // just under critical, so grains settle without bouncing
const CURRENT = 95; // strength of the swirling drift
const LIFT = 38; // vapour rises a little

interface Letter {
  text: string;
  x: number;
  y: number;
  color: string;
  font: string;
}

/** One small square of a letter. It is drawn only while it is away from its place. */
interface Grain {
  x: number;
  y: number;
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  ink: number;
  chance: number;
  until: number;
  loose: boolean;
  color: string;
}

/** Every visible letter with its place and look, so the drawing matches the page's own layout and line breaks. */
function readLetters(host: HTMLElement, pen: CanvasRenderingContext2D, pad: number): Letter[] {
  const box = host.getBoundingClientRect();
  const letters: Letter[] = [];
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const style = getComputedStyle(node.parentElement!);
    const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    pen.font = font;
    const ascent = pen.measureText('x').fontBoundingBoxAscent;
    let at = 0;
    for (const text of node.textContent ?? '') {
      range.setStart(node, at);
      at += text.length;
      range.setEnd(node, at);
      const rect = range.getBoundingClientRect();
      if (text.trim() && rect.width) {
        letters.push({ text, x: rect.left - box.left + pad, y: rect.top - box.top + pad + ascent, color: style.color, font });
      }
    }
  }
  return letters;
}

/**
 * Text that dissolves into vapour along the cursor's path, then flows back in about a second.
 * At rest the page's own text shows; a canvas stands in for it only while something is drifting.
 * Does nothing for visitors who prefer reduced motion.
 */
export function VaporText({ children, restoreAfter = 0.35, paused = false }: VaporTextProps) {
  const host = useRef<HTMLSpanElement>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  const settings = useRef({ restoreAfter, paused });
  settings.current = { restoreAfter, paused };

  useEffect(() => {
    const element = host.current;
    const canvas = layer.current;
    const pen = canvas?.getContext('2d', { willReadFrequently: true });
    if (!element || !canvas || !pen) return undefined;
    const text = element.querySelector<HTMLElement>('.vapor-text__words')!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    let letters: Letter[] = [];
    let grains: Grain[] = [];
    let live: Grain[] = [];
    let built = '';
    let width = 0;
    let height = 0;
    let size = 0; // font size
    let cell = 1; // size of one grain
    let frame = 0;
    let last = 0;
    let previous: { x: number; y: number; at: number } | null = null;

    const drawLetters = () => {
      pen.globalAlpha = 1;
      for (const letter of letters) {
        pen.font = letter.font;
        pen.fillStyle = letter.color;
        pen.fillText(letter.text, letter.x, letter.y);
      }
    };

    /** Reads the words again if their size, colours or wording changed since the last time. */
    const build = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const colors = [text, ...text.querySelectorAll('*')].map((part) => getComputedStyle(part).color);
      const look = [text.offsetWidth, text.offsetHeight, ratio, text.textContent, ...colors].join('|');
      if (look === built) return;
      built = look;
      size = parseFloat(getComputedStyle(text).fontSize);
      const pad = Math.round(size * 0.6); // room for the vapour outside the words
      width = text.offsetWidth + pad * 2;
      height = text.offsetHeight + pad * 2;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      Object.assign(canvas.style, { width: `${width}px`, height: `${height}px`, left: `${-pad}px`, top: `${-pad}px` });
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      letters = readLetters(text, pen, pad);
      pen.clearRect(0, 0, width, height);
      drawLetters();

      // Remember where the ink is, and its colour.
      const step = Math.max(1, Math.round(ratio));
      cell = step / ratio;
      grains = [];
      const { data, width: w, height: h } = pen.getImageData(0, 0, canvas.width, canvas.height);
      for (let y = 0; y + step <= h; y += step) {
        for (let x = 0; x + step <= w; x += step) {
          let sum = 0;
          let best = 0;
          let color = 0;
          for (let j = 0; j < step; j++) {
            for (let i = 0; i < step; i++) {
              const at = ((y + j) * w + x + i) * 4;
              sum += data[at + 3];
              if (data[at + 3] > best) {
                best = data[at + 3];
                color = at;
              }
            }
          }
          const ink = sum / (step * step * 255);
          if (ink <= 0.03) continue;
          grains.push({
            x: x / ratio,
            y: y / ratio,
            dx: 0,
            dy: 0,
            vx: 0,
            vy: 0,
            ink,
            chance: Math.random(),
            until: 0,
            loose: false,
            color: `rgb(${data[color]} ${data[color + 1]} ${data[color + 2]})`,
          });
        }
      }
    };

    /** Hands the words back to the page. */
    const rest = () => {
      frame = 0;
      element.removeAttribute('data-drifting');
      pen.clearRect(0, 0, width, height);
    };

    const tick = (ms: number) => {
      const now = ms / 1000;
      const dt = Math.min(0.033, Math.max(0, now - last));
      last = now;
      pen.clearRect(0, 0, width, height);
      drawLetters();

      const drag = Math.exp(-2.4 * dt);
      const scale = size / 110; // small text gets a gentler drift
      live = live.filter((grain) => {
        if (now < grain.until) {
          // Drifting: a slow swirling current carries the grain, so the vapour forms wisps, not a shape.
          const swirl = (Math.sin(grain.x * 0.021 + now * 1.7 + grain.chance * 2) + Math.cos(grain.y * 0.027 - now * 1.3)) * 2.2;
          grain.vx = (grain.vx + Math.cos(swirl) * CURRENT * scale * dt) * drag;
          grain.vy = (grain.vy + (Math.sin(swirl) * CURRENT - LIFT) * scale * dt) * drag;
        } else {
          // Flowing back home on a damped spring.
          grain.vx += (-grain.dx * SPRING - grain.vx * DAMPING) * dt;
          grain.vy += (-grain.dy * SPRING - grain.vy * DAMPING) * dt;
          if (Math.abs(grain.dx) + Math.abs(grain.dy) < 0.3 && Math.abs(grain.vx) + Math.abs(grain.vy) < 6) {
            grain.loose = false;
            grain.dx = grain.dy = grain.vx = grain.vy = 0;
            return false;
          }
        }
        grain.dx += grain.vx * dt;
        grain.dy += grain.vy * dt;
        // This bit of the letter has left its place.
        pen.clearRect(grain.x, grain.y, cell, cell);
        return true;
      });

      const fade = size * 0.55;
      let color = '';
      for (const grain of live) {
        if (grain.color !== color) pen.fillStyle = color = grain.color;
        pen.globalAlpha = grain.ink * Math.max(0.1, 1 - Math.hypot(grain.dx, grain.dy) / fade);
        pen.fillRect(grain.x + grain.dx, grain.y + grain.dy, cell, cell);
      }

      if (live.length) frame = requestAnimationFrame(tick);
      else rest();
    };

    /** Loosens the grains near the line the cursor just travelled. */
    const disturb = (x0: number, y0: number, x1: number, y1: number, now: number) => {
      const reach = size * 0.2;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const length = Math.hypot(dx, dy);
      const ux = length ? dx / length : 0;
      const uy = length ? dy / length : 0;
      for (const grain of grains) {
        const along = length ? Math.min(1, Math.max(0, ((grain.x - x0) * dx + (grain.y - y0) * dy) / (length * length))) : 0;
        const awayX = grain.x - (x0 + dx * along);
        const awayY = grain.y - (y0 + dy * along);
        const distance = Math.hypot(awayX, awayY);
        if (distance > reach * 1.8) continue;
        // The edge of the gap wanders in slow waves with a light speckle, so it never looks like a stamped shape.
        const falloff = Math.exp(-((distance / reach) ** 2) * 0.7);
        const wave = Math.sin(grain.x * 0.045 + grain.y * 0.03 + now * 3) * Math.sin(grain.y * 0.05 - grain.x * 0.02);
        if (falloff < 0.5 + wave * 0.22 + (grain.chance - 0.5) * 0.25) continue;
        const kick = (25 + Math.random() * 60) * falloff * (size / 110);
        grain.vx += (awayX / (distance || 1)) * kick * 0.5 + ux * kick + (Math.random() - 0.5) * 24;
        grain.vy += (awayY / (distance || 1)) * kick * 0.5 + uy * kick + (Math.random() - 0.5) * 24 - 10;
        grain.until = now + settings.current.restoreAfter + Math.random() * 0.2;
        if (!grain.loose) {
          grain.loose = true;
          live.push(grain);
        }
      }
      if (!frame && live.length) {
        last = now;
        element.setAttribute('data-drifting', '');
        // Drawn at once, so the words never blink between the page's text and the canvas
        tick(now * 1000);
      }
    };

    const onPointer = (event: PointerEvent) => {
      if (reduced.matches || settings.current.paused) return;
      if (!frame) build();
      const bounds = canvas.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      const now = performance.now() / 1000;
      // Join this position to the last one, so a fast sweep leaves one continuous trail.
      const from = previous && now - previous.at < 0.15 ? previous : { x, y };
      previous = { x, y, at: now };
      disturb(from.x, from.y, x, y, now);
    };
    const onLeave = () => {
      previous = null;
    };
    /** A new size or theme mid-drift: the drawing is out of date, so the page's text takes over. */
    const settle = () => {
      if (!frame) return;
      cancelAnimationFrame(frame);
      for (const grain of live) {
        grain.loose = false;
        grain.dx = grain.dy = grain.vx = grain.vy = 0;
      }
      live = [];
      rest();
    };

    element.addEventListener('pointermove', onPointer);
    element.addEventListener('pointerdown', onPointer);
    element.addEventListener('pointerleave', onLeave);
    window.addEventListener('resize', settle);
    const themeObserver = new MutationObserver(settle);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return () => {
      settle();
      element.removeEventListener('pointermove', onPointer);
      element.removeEventListener('pointerdown', onPointer);
      element.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', settle);
      themeObserver.disconnect();
    };
  }, []);

  return (
    <span ref={host} className="vapor-text">
      <span className="vapor-text__words">{children}</span>
      <canvas ref={layer} aria-hidden="true" />
    </span>
  );
}
