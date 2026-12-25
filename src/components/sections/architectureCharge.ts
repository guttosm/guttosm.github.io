import { CABLES, FRAME, OUTLINES, SOURCES, WATCH_LINES, type PartId, type Point } from '../../data/architecture';
import { roundedLine, tracePath } from '../../utils/cablePath';

/*
 * The electricity that runs through the architecture. Each wave leaves from Route 53, AWS and Datadog's line, and every
 * part that it reaches lights up and passes it on. What is drawn depends only on the time within the wave.
 */

/** Along the arrows and along Datadog's line, in px of the picture a second. */
const SPEED = 430;
const WATCH_SPEED = 1000;
/** How long a part keeps the charge before it passes it on, and how long a part glows, in seconds. */
const HOLD = 0.1;
const GLOW = 1.15;
/** How long a cable stays lit behind the charge. */
const AFTERGLOW = 0.45;
/** After the last part is reached. */
const REST = 1.2;
/** Room for the glow around a part. */
const PAD = 34;

export interface Wire {
  from: string;
  to: string;
  /** Where it starts and ends, for the cables: the charge goes through a topic from the end where it comes in */
  points?: readonly Point[];
  inside?: boolean;
  length: number;
  speed: number;
}

export interface Timing {
  start: number;
  end: number;
}

export const isPart = (id: string): id is PartId => id in OUTLINES;

/** When the charge enters and leaves each wire, in seconds. A wire that nothing leads to is left out. */
export function timeCharge<T extends Wire>(wires: readonly T[]) {
  const arrival = new Map<string, number>(SOURCES.map((id) => [id, 0]));
  const times = new Map<T, Timing>();
  for (let changed = true; changed; ) {
    changed = false;
    for (const wire of wires) {
      const reached = arrival.get(wire.from);
      if (reached === undefined) continue;
      const feed = wire.inside ? wires.find((other) => !other.inside && other.to === wire.from && meets(other, wire)) : undefined;
      const from = feed ? times.get(feed)?.end : reached;
      if (from === undefined) continue;
      const start = from + (isPart(wire.from) ? HOLD : 0);
      const end = start + wire.length / wire.speed;
      if (times.get(wire)?.start !== start) {
        times.set(wire, { start, end });
        changed = true;
      }
      if (end < (arrival.get(wire.to) ?? Infinity) - 1e-6) {
        arrival.set(wire.to, end);
        changed = true;
      }
    }
  }
  const last = Math.max(...Array.from(times.values(), ({ end }) => end));
  return { arrival, times, duration: last + REST };
}

const meets = (before: Wire, after: Wire) => String(before.points?.[before.points.length - 1]) === String(after.points?.[0]);

/** Every wire as points about 5 px apart. */
export function traceWires() {
  const trace = (wire: Omit<Wire, 'length'>, line: string) => ({ ...wire, ...tracePath(line, 5) });
  return [
    ...CABLES.map((cable) => trace({ ...cable, speed: SPEED }, roundedLine(cable.points))),
    ...WATCH_LINES.map((line) => trace({ from: 'watch', to: 'datadog', speed: WATCH_SPEED }, line)),
  ];
}

const PART_IDS = Object.keys(OUTLINES) as PartId[];

/** The box around an outline, from its numbers. */
function boxOf(outline: string) {
  const numbers = (outline.match(/-?[\d.]+/g) ?? []).map(Number);
  const xs = numbers.filter((_, index) => index % 2 === 0);
  const ys = numbers.filter((_, index) => index % 2 === 1);
  const [left, top] = [Math.min(...xs) - PAD, Math.min(...ys) - PAD];
  return { left, top, width: Math.max(...xs) + PAD - left, height: Math.max(...ys) + PAD - top };
}

/** Draws the electricity on a canvas over the picture. Undefined where the browser can't. */
export function createCharge(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) return undefined;

  const shapes = new Map(PART_IDS.map((id) => [id, { path: new Path2D(OUTLINES[id]), box: boxOf(OUTLINES[id]) }]));
  const traced = traceWires();
  const { times, duration } = timeCharge(traced);
  const wires = traced.flatMap((wire) => {
    const time = times.get(wire);
    const outline = isPart(wire.from) && !wire.inside ? shapes.get(wire.from)?.path : undefined;
    // The charge does not show where its cable runs behind the part it leaves
    const hidden = wire.track.map(([x, y]) => outline !== undefined && context.isPointInPath(outline, x, y));
    return time ? [{ ...wire, ...time, hidden }] : [];
  });

  let scale = 0;
  let dark = false;
  const glows = new Map<PartId, HTMLCanvasElement>();
  /** Each part's glow is painted once and then only faded, which keeps every frame cheap. */
  const prepare = () => {
    const nextScale = (canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)) / FRAME.width;
    const nextDark = document.documentElement.dataset.theme !== 'light';
    if (nextScale === 0 || (nextScale === scale && nextDark === dark)) return;
    [scale, dark] = [nextScale, nextDark];
    canvas.width = Math.round(FRAME.width * scale);
    canvas.height = Math.round(FRAME.height * scale);
    for (const [id, { path, box }] of shapes) {
      const sheet = document.createElement('canvas');
      sheet.width = Math.ceil(box.width * scale);
      sheet.height = Math.ceil(box.height * scale);
      const glow = sheet.getContext('2d');
      if (!glow) continue;
      glow.setTransform(scale, 0, 0, scale, -box.left * scale, -box.top * scale);
      glow.lineJoin = 'round';
      glow.shadowColor = dark ? '#2bff88' : '#00d95f';
      glow.strokeStyle = dark ? '#5dffa6' : '#00c853';
      for (const [blur, width] of [[30, 5], [14, 4], [5, 3]]) {
        glow.shadowBlur = blur * scale;
        glow.lineWidth = width;
        glow.stroke(path);
      }
      glow.shadowBlur = 0;
      glow.globalAlpha = 0.16;
      glow.fillStyle = '#19ff7d';
      glow.fill(path);
      glows.set(id, sheet);
    }
  };

  /** A line along part of a wire, which jumps from side to side like a spark. */
  const bolt = (
    { track, hidden }: (typeof wires)[number],
    [from, to]: readonly [number, number],
    { jitter, width, color, alpha }: { jitter: number; width: number; color: string; alpha: number },
  ) => {
    context.beginPath();
    let drawing = false;
    for (let step = from; step <= to; step++) {
      if (hidden[step]) {
        drawing = false;
        continue;
      }
      const [x, y] = track[step];
      const [beforeX, beforeY] = track[Math.max(0, step - 1)];
      const [afterX, afterY] = track[Math.min(track.length - 1, step + 1)];
      const length = Math.hypot(afterX - beforeX, afterY - beforeY) || 1;
      const off = step === to || step === from ? 0 : ((Math.random() * 2 - 1) * jitter) / length;
      const [atX, atY] = [x - (afterY - beforeY) * off, y + (afterX - beforeX) * off];
      if (drawing) context.lineTo(atX, atY);
      else context.moveTo(atX, atY);
      drawing = true;
    }
    context.strokeStyle = color;
    context.lineWidth = width;
    context.globalAlpha = alpha;
    context.stroke();
  };

  /** The bright ball at the front. */
  const head = ([x, y]: Point) => {
    const light = context.createRadialGradient(x, y, 0, x, y, 19);
    light.addColorStop(0, '#fff');
    light.addColorStop(0.28, '#7dffb6');
    light.addColorStop(0.55, 'rgb(0 240 112 / 0.55)');
    light.addColorStop(1, 'rgb(0 240 112 / 0)');
    context.globalAlpha = 1;
    context.shadowBlur = 0;
    context.fillStyle = light;
    context.beginPath();
    context.arc(x, y, 19, 0, Math.PI * 2);
    context.fill();
  };

  /** What flies off where it lands. */
  const sparks = ([x, y]: Point, age: number) => {
    context.shadowBlur = 8 * scale;
    context.strokeStyle = '#19f57f';
    context.lineWidth = 2.6;
    context.globalAlpha = (1 - age) * 0.9;
    const near = 7 + 26 * age;
    for (let index = 0; index < 6; index++) {
      const angle = index * 1.05 + x;
      context.beginPath();
      context.moveTo(x + Math.cos(angle) * near, y + Math.sin(angle) * near * 0.62);
      context.lineTo(x + Math.cos(angle) * (near + 9), y + Math.sin(angle) * (near + 9) * 0.62);
      context.stroke();
    }
  };

  const clear = () => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
  };

  /** Draws one moment, and returns the parts that have just been reached. */
  const paint = (time: number): ReadonlySet<PartId> => {
    prepare();
    clear();
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.lineCap = context.lineJoin = 'round';

    const lit = new Set<PartId>();
    const energise = (id: PartId, at: number) => {
      const age = time - at;
      const sheet = glows.get(id);
      const box = shapes.get(id)?.box;
      if (age < 0 || age > GLOW || !sheet || !box) return;
      if (age < 0.6) lit.add(id);
      const flicker = age < 0.3 ? 0.78 + Math.random() * 0.22 : 1;
      context.globalAlpha = Math.min(1, age / 0.07) * (1 - age / GLOW) ** 1.4 * flicker;
      context.drawImage(sheet, box.left, box.top, sheet.width / scale, sheet.height / scale);
    };
    for (const id of SOURCES) if (isPart(id)) energise(id, 0);

    for (const wire of wires) {
      const { to, start, end, track, speed } = wire;
      if (isPart(to)) energise(to, end);
      if (time < start || time > end + AFTERGLOW) continue;
      const watching = speed === WATCH_SPEED;
      const last = track.length - 1;
      const at = Math.min(last, Math.round(((time - start) / (end - start)) * last));
      const age = Math.max(0, time - end) / AFTERGLOW;
      context.shadowColor = '#00ff73';
      context.shadowBlur = 16 * scale;
      const tail = watching ? Math.max(0, at - 90) : 0;
      bolt(wire, [tail, at], { jitter: 0, width: 5, color: '#00e868', alpha: 0.55 * (1 - age) });
      if (time <= end && !wire.hidden[at]) {
        const front = [Math.max(0, at - (watching ? 44 : 24)), at] as const;
        bolt(wire, front, { jitter: 9, width: 2, color: '#3dff94', alpha: 0.9 });
        bolt(wire, front, { jitter: 5, width: 2.4, color: '#00f070', alpha: 0.95 });
        bolt(wire, front, { jitter: 1.4, width: 4, color: '#eafff2', alpha: 1 });
        head(track[at]);
      } else if (time > end && isPart(to)) sparks(track[last], age);
      context.shadowBlur = 0;
    }
    context.globalAlpha = 1;
    return lit;
  };

  return { duration, paint, clear };
}
