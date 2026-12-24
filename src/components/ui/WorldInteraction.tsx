import { useEffect, useRef, useState } from 'react';
import { BOTTOM, LEFT, ROW, ROWS, STEP, TOP } from '../../data/worldDots';
import { cx } from '../../utils/cx';
import './WorldInteraction.css';

export interface MapPlace {
  lat: number;
  lon: number;
}

export interface MapSource extends MapPlace {
  id: string;
  label: string;
}

interface WorldInteractionProps {
  /** Up to six places. Each takes the colour `--city-N` of its position, set in the CSS. */
  sources: readonly MapSource[];
  /** Name shown above the badge the signals arrive at. */
  target: string;
  /** What the picture shows, for screen readers. */
  label: string;
  /** Where the badge sits. Defaults to northern Virginia. */
  hub?: MapPlace;
  /** Typical milliseconds between signals. The real gaps vary around it. */
  interval?: number;
  /** Seconds a signal takes to arrive. */
  travel?: number;
  className?: string;
}

const WIDTH = 800;
const SCALE = WIDTH / 360;
const HEIGHT = Math.round((TOP - BOTTOM + 3) * SCALE);

/** Flat (equirectangular) position of a latitude and longitude on the map. */
const project = ({ lat, lon }: MapPlace) => ({
  x: ((((lon - LEFT) % 360) + 360) % 360) * SCALE,
  y: (TOP + 1.5 - lat) * SCALE,
});

// Every land dot, in map units. Odd rows sit half a step to the right, so dots nest instead of forming squares.
const DOTS = ROWS.flatMap((row, r) =>
  Array.from(row, (cell, c) => (cell === '#' ? [(c + 0.5 + (r % 2) * 0.5) * STEP * SCALE, (r * ROW + 1.5) * SCALE] : null)).filter(
    (dot): dot is number[] => dot !== null,
  ),
);

const DOT = STEP * SCALE * 0.26; // radius of a land dot, small enough to leave clear gaps
const RIPPLE = 1.5; // seconds
const TRAIL = 1.1; // seconds the full path lingers after arrival
const TAIL = 0.35; // share of the path covered by the comet's tail
const CITY_COLOURS = 6;

const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

/** A curve from a source to the hub, bowed upward. */
function curve(source: MapPlace, hub: MapPlace) {
  const start = project(source);
  const end = project(hub);
  const lift = Math.hypot(end.x - start.x, end.y - start.y) * 0.3;
  const bend = { x: (start.x + end.x) / 2, y: Math.max(0, (start.y + end.y) / 2 - lift) };
  const at = (t: number) => ({
    x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * bend.x + t ** 2 * end.x,
    y: (1 - t) ** 2 * start.y + 2 * (1 - t) * t * bend.y + t ** 2 * end.y,
  });
  return { start, end, at };
}

interface Signal {
  from: string;
  /** A rejected one: drawn in the error colour, and small. */
  rejected: boolean;
  /** How heavy the comet is drawn, for batches of very different sizes. */
  weight: number;
  sent: number;
  landed: boolean;
}

const DEFAULT_HUB: MapPlace = { lat: 39, lon: -77 };

/**
 * A dotted world map where signals travel from places into one badge. The traffic is made up.
 * It runs only while the map is on screen and the tab is open, and stands still for visitors who
 * prefer reduced motion. Colours come from the CSS, so the map follows the site's theme.
 */
export function WorldInteraction({ sources, target, label, hub = DEFAULT_HUB, interval = 1500, travel = 1.3, className }: WorldInteractionProps) {
  const map = useRef<HTMLDivElement>(null);
  /** Places with a signal on the way, so their names can light up. */
  const [sending, setSending] = useState<readonly string[]>([]);

  // The drawing reads these without being restarted on every render.
  const scene = useRef({ sources, hub, interval, travel });
  scene.current = { sources, hub, interval, travel };

  useEffect(() => {
    const host = map.current;
    // Without these the map stays an empty frame: the legend beside it still names every place.
    if (!host || typeof ResizeObserver === 'undefined' || typeof IntersectionObserver === 'undefined') return undefined;
    const canvas = document.createElement('canvas');
    const land = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const landPen = land.getContext('2d');
    if (!context || !landPen) return undefined;
    host.appendChild(canvas);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timers = new Set<number>();
    let signals: Signal[] = [];
    let queue: string[] = [];
    let sent = 0;
    let unit = 1; // canvas pixels per map unit
    let frame = 0;
    let onScreen = false;
    let simulating = false;
    let colours = { land: '', error: '', head: '', cities: [] as string[] };

    const readColours = () => {
      const style = getComputedStyle(host);
      const read = (name: string) => style.getPropertyValue(name).trim();
      colours = {
        land: read('--map-land'),
        error: read('--map-error'),
        head: read('--map-head'),
        cities: Array.from({ length: CITY_COLOURS }, (_, i) => read(`--city-${i + 1}`)),
      };
    };
    const cityColour = (id: string) => {
      const index = scene.current.sources.findIndex((source) => source.id === id);
      return colours.cities[Math.max(0, index) % CITY_COLOURS];
    };

    const circle = (pen: CanvasRenderingContext2D, x: number, y: number, r: number) => {
      pen.beginPath();
      pen.arc(x, y, r, 0, Math.PI * 2);
    };

    const paintLand = () => {
      landPen.setTransform(1, 0, 0, 1, 0, 0);
      landPen.clearRect(0, 0, land.width, land.height);
      landPen.setTransform(unit, 0, 0, unit, 0, 0);
      landPen.fillStyle = colours.land;
      for (const [x, y] of DOTS) {
        circle(landPen, x, y, DOT);
        landPen.fill();
      }
    };

    const draw = () => {
      if (!canvas.width) return;
      const { sources, hub, travel } = scene.current;
      const now = performance.now() / 1000;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(land, 0, 0);
      context.setTransform(unit, 0, 0, unit, 0, 0);
      const center = project(hub);
      const busy = new Set<string>();

      signals = signals.filter((signal) => now - signal.sent < travel + Math.max(RIPPLE, TRAIL));
      for (const signal of signals) {
        const source = sources.find((item) => item.id === signal.from);
        if (!source) continue;
        const line = curve(source, hub);
        const age = now - signal.sent;
        const tone = signal.rejected ? colours.error : cityColour(signal.from);
        const head = ease(Math.min(1, age / travel));
        const after = age - travel;

        // The path: drawn faintly behind the comet, then fading out after arrival.
        context.strokeStyle = tone;
        context.lineWidth = 0.8;
        context.globalAlpha = 0.28 * (after > 0 ? Math.max(0, 1 - after / TRAIL) : 1);
        context.beginPath();
        context.moveTo(line.start.x, line.start.y);
        for (let i = 1; i <= 40; i++) {
          const p = line.at((i / 40) * head);
          context.lineTo(p.x, p.y);
        }
        context.stroke();

        if (after < 0) {
          busy.add(source.id);
          // Tail segments grow brighter and thicker toward the head.
          context.lineCap = 'round';
          for (let i = 0; i < 16; i++) {
            const from = line.at(Math.max(0, head - TAIL * (1 - i / 16)));
            const to = line.at(Math.max(0, head - TAIL * (1 - (i + 1) / 16)));
            context.globalAlpha = (i + 1) / 16;
            context.lineWidth = (0.4 + ((i + 1) / 16) * 2) * signal.weight;
            context.beginPath();
            context.moveTo(from.x, from.y);
            context.lineTo(to.x, to.y);
            context.stroke();
          }
          const p = line.at(head);
          context.globalAlpha = 1;
          context.fillStyle = colours.head === 'place' ? tone : colours.head;
          context.shadowColor = tone;
          context.shadowBlur = 14 * unit;
          circle(context, p.x, p.y, 2.2 * signal.weight);
          context.fill();
          context.shadowBlur = 0;
          // A short pulse where the signal left from.
          const pulse = Math.min(1, age / 0.8);
          context.lineWidth = 1.5;
          context.globalAlpha = 1 - pulse;
          circle(context, line.start.x, line.start.y, 4 + pulse * 20);
          context.stroke();
          context.fillStyle = tone;
          context.globalAlpha = 0.35 * (1 - pulse);
          circle(context, line.start.x, line.start.y, 4 + pulse * 10);
          context.fill();
        } else {
          if (!signal.landed) {
            signal.landed = true;
            setSending((list) => {
              const index = list.indexOf(signal.from);
              return index < 0 ? list : list.filter((_, i) => i !== index);
            });
          }
          const p = Math.min(1, after / RIPPLE);
          if (p < 1) {
            // A ring spreads from the hub and lights the land dots it crosses.
            const radius = 8 + (1 - (1 - p) ** 2) * 70;
            context.fillStyle = tone;
            for (const [x, y] of DOTS) {
              const near = 1 - Math.abs(Math.hypot(x - center.x, y - center.y) - radius) / 12;
              if (near <= 0) continue;
              context.globalAlpha = near * (1 - p);
              circle(context, x, y, DOT * 1.2 + near * 0.6);
              context.fill();
            }
            context.lineWidth = 0.8;
            context.globalAlpha = 0.45 * (1 - p);
            circle(context, center.x, center.y, radius);
            context.stroke();
          }
        }
      }

      context.globalAlpha = 1;
      for (const source of sources) {
        const at = project(source);
        const colour = cityColour(source.id);
        // At least a few real pixels wide, so places stay visible on a phone.
        const size = Math.max(3, (2.5 * Math.min(window.devicePixelRatio, 2)) / unit);
        context.fillStyle = colour;
        // The place glows while its signal is on the way.
        context.shadowColor = colour;
        context.shadowBlur = busy.has(source.id) ? 16 * unit : 0;
        circle(context, at.x, at.y, busy.has(source.id) ? size * 1.4 : size);
        context.fill();
        context.shadowBlur = 0;
      }
    };

    // Frames run only while a signal is alive; between signals the map costs nothing.
    const tick = () => {
      draw();
      frame = signals.length ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const later = (run: () => void, ms: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        run();
      }, ms);
      timers.add(timer);
    };
    const send = (from: string) => {
      // The first few all succeed, so the map opens calm. After that about one in ten is rejected.
      const rejected = sent++ >= 6 && Math.random() < 0.1;
      const weight = rejected ? 0.6 : Math.min(1.7, Math.max(0.6, Math.sqrt(0.12 + Math.random() ** 2 * 2.3)));
      signals.push({ from, rejected, weight, sent: performance.now() / 1000, landed: false });
      setSending((list) => [...list, from]);
      wake();
    };
    const fire = () => {
      const { sources, interval } = scene.current;
      // Now and then a few places send at almost the same moment.
      const burst = Math.random() < 0.25 ? 2 + Math.floor(Math.random() * 2) : 1;
      for (let i = 0; i < burst && sources.length; i++) {
        // Places take turns in a shuffled order, so none stays quiet for long.
        if (!queue.length) queue = sources.map((source) => source.id).sort(() => Math.random() - 0.5);
        const from = queue.pop()!;
        later(() => send(from), i * (90 + Math.random() * 220));
      }
      // Uneven gaps: often short, sometimes a long pause.
      later(fire, interval * (0.3 + Math.random() ** 2 * 1.9));
    };

    /** Starts or stops the made-up traffic to match what the visitor can see. */
    const sync = () => {
      const run = onScreen && !document.hidden && !reduced.matches;
      if (run === simulating) return;
      simulating = run;
      if (run) {
        later(fire, 200);
        return;
      }
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      cancelAnimationFrame(frame);
      frame = 0;
      signals = [];
      setSending([]);
      draw();
    };

    const sizeObserver = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      canvas.width = land.width = Math.round(host.clientWidth * ratio);
      canvas.height = land.height = Math.round(host.clientHeight * ratio);
      unit = canvas.width / WIDTH;
      paintLand();
      draw();
    });
    const viewObserver = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    // The theme toggle sets data-theme on <html>; the colours are read again when it changes.
    const themeObserver = new MutationObserver(() => {
      readColours();
      paintLand();
      draw();
    });

    readColours();
    sizeObserver.observe(host);
    viewObserver.observe(host);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);

    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      viewObserver.disconnect();
      themeObserver.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', sync);
      canvas.remove();
    };
  }, []);

  const center = project(hub);
  const place = (at: { x: number; y: number }) => ({ left: `${(at.x / WIDTH) * 100}%`, top: `${(at.y / HEIGHT) * 100}%` });

  return (
    <div className={cx('world-map', className)} role="img" aria-label={label}>
      <div className="world-map__stage" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
        <div ref={map} className="world-map__canvas" />
        {sources.map((source) => (
          <span key={source.id} className="world-map__city" style={place(project(source))} data-sending={sending.includes(source.id) || undefined}>
            {source.label}
          </span>
        ))}
        <div className="world-map__hub" style={place(center)}>
          <span className="world-map__ring" />
          <span className="world-map__badge">
            <Thumbprint />
          </span>
          <span className="world-map__target">{target}</span>
        </div>
      </div>
    </div>
  );
}

/** A thumbprint: wide, with ridges circling a centre. Stands for an identity service. */
function Thumbprint() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round">
      {/* Oval ridges from the outside in, each broken in a different place. */}
      <path d="M5.96 20.06A9.4 10.53 0 0 1 8.48 2.24" />
      <path d="M12.66 1.5A9.4 10.53 0 0 1 17.26 20.73" />
      <path d="M9.81 19.56A7.1 7.95 0 1 1 18.02 7.79" />
      <path d="M19.06 11.17A7.1 7.95 0 0 1 13.72 19.72" />
      <path d="M7.55 9.99A4.8 5.38 0 1 1 14.25 16.75" />
      <path d="M12.17 17.37A4.8 5.38 0 0 1 7.25 12.75" />
      <path d="M9.95 13.61A2.5 2.8 0 1 1 13.86 13.87" />
      <path d="M12 11.2v1.7" />
    </svg>
  );
}
