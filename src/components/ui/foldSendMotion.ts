/**
 * The choreography of the FoldSend button, as plain functions of time: ask for a moment and get every
 * position, angle and opacity at that moment. Times are in milliseconds after the click.
 */

type Ease = (progress: number) => number;
type Point = readonly [number, number];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;

/** The same curve as CSS cubic-bezier(). */
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const at = (a: number, b: number, s: number) => 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s * s * b + s ** 3;
  return (progress) => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i += 1) {
      const middle = (low + high) / 2;
      if (at(x1, x2, middle) < progress) low = middle;
      else high = middle;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

const linear: Ease = (progress) => progress;
const accelerate = bezier(0.42, 0, 1, 1);
const decelerate = bezier(0, 0, 0.58, 1);
const accelerateAndStop = bezier(0.42, 0, 0.58, 1);
const glide = bezier(0.22, 1, 0.3, 1);
const settle = bezier(0.24, 0.78, 0.3, 1);
const quickStart = bezier(0.22, 1, 0.36, 1);

/** Moves through `values`, reaching each one at its share of the way in `stops`, easing every leg. */
function through(progress: number, stops: readonly number[], values: readonly number[], ease: Ease): number {
  const p = clamp01(progress);
  let leg = 0;
  while (leg < stops.length - 2 && p > stops[leg + 1]) leg += 1;
  const share = (p - stops[leg]) / (stops[leg + 1] - stops[leg]);
  return lerp(values[leg], values[leg + 1], ease(clamp01(share)));
}

const tween = (time: number, start: number, duration: number, from: number, to: number, ease: Ease) =>
  lerp(from, to, ease(clamp01((time - start) / duration)));

/* ---- When things happen ---- */

export const FOLD = 480;
const TAKE_OFF = 1125;
const FLIGHT = 570;
/** The plane is gone: the check appears and the mail app opens */
export const DELIVERED = TAKE_OFF + FLIGHT;
/** The button turns back into itself */
export const RESET = DELIVERED + 1700;
export const END = RESET + 400;

/* ---- The paper plane: its corners in a 32 × 32 box, flat, half folded and folded ---- */

interface Pose {
  /** Left wing tip, nose, right wing tip, notch */
  body: readonly Point[];
  crease: readonly Point[];
  flap: readonly Point[];
}

const POSES: readonly [Pose, Pose, Pose] = [
  { body: [[2, 11], [29, 3], [20.4, 30], [13.8, 17.5]], crease: [[14, 18], [27.5, 4.5]], flap: [[14, 18], [14, 18], [14, 18]] },
  { body: [[2, 10], [30, 9], [7, 24], [12.5, 15]], crease: [[12, 15], [28, 10]], flap: [[12, 15], [9, 22], [15, 18]] },
  { body: [[2, 7], [31, 11.4], [7, 28], [11.2, 15.4]], crease: [[11, 15.5], [29, 12]], flap: [[11, 15.5], [16, 22], [17, 14.5]] },
];
const CORNER_RADII = [2.2, 2.9, 2.1, 0.8];

const round = (value: number) => Math.round(value * 1000) / 1000;
const show = ([x, y]: Point) => `${round(x)} ${round(y)}`;

function towards([x, y]: Point, target: Point, distance: number): Point {
  const length = Math.hypot(target[0] - x, target[1] - y) || 1;
  return [x + ((target[0] - x) * distance) / length, y + ((target[1] - y) * distance) / length];
}

/** A closed outline whose corners are rounded off. */
function roundedOutline(corners: readonly Point[]): string {
  return (
    corners
      .map((corner, i) => {
        const before = corners[(i + corners.length - 1) % corners.length];
        const after = corners[(i + 1) % corners.length];
        const radius = CORNER_RADII[i];
        return `${i ? 'L' : 'M'}${show(towards(corner, before, radius))}Q${show(corner)} ${show(towards(corner, after, radius))}`;
      })
      .join('') + 'Z'
  );
}

const line = (points: readonly Point[]) => 'M' + points.map(show).join('L');

/** The plane's three lines, `fold` going from 0 (flat) to 1 (folded). */
export function planeShape(fold: number) {
  const first = fold < 0.5;
  const from = POSES[first ? 0 : 1];
  const to = POSES[first ? 1 : 2];
  const share = accelerateAndStop(clamp01(first ? fold * 2 : fold * 2 - 1));
  const between = (part: keyof Pose) =>
    from[part].map(([x, y], i): Point => [lerp(x, to[part][i][0], share), lerp(y, to[part][i][1], share)]);
  return {
    body: roundedOutline(between('body')),
    crease: line(between('crease')),
    flap: line(between('flap')),
    flapOpacity: 0.85 * accelerateAndStop(clamp01(fold)),
  };
}

/* ---- Everything else ---- */

export interface Sizes {
  /** Width of the whole button, and of its label, at rest */
  rest: number;
  restLabel: number;
  /** Width of the label shown once the plane is gone */
  doneLabel: number;
}

const SMALL = 62;
const ICON = 23;

export interface Pose3D {
  x: number;
  y: number;
  scale: number;
  rotate: number;
  tiltX: number;
  tiltY: number;
}

const STILL: Pose3D = { x: 0, y: 0, scale: 1, rotate: 0, tiltX: 0, tiltY: 0 };

export const transformOf = ({ x, y, scale, rotate, tiltX, tiltY }: Pose3D) =>
  `translate(${round(x)}px, ${round(y)}px) scale(${round(scale)}) rotate(${round(rotate)}deg) ` +
  `rotateX(${round(tiltX)}deg) rotateY(${round(tiltY)}deg)`;

function foldTurn(progress: number): Pose3D {
  const half = [0, 0.5, 1];
  return {
    ...STILL,
    scale: through(progress, half, [1, 0.86, 1], accelerateAndStop),
    rotate: through(progress, half, [0, -16, 0], accelerateAndStop),
    tiltX: through(progress, [0, 1 / 3, 2 / 3, 1], [0, 58, -10, 0], accelerateAndStop),
    tiltY: through(progress, half, [0, 20, 0], accelerateAndStop),
  };
}

/** Waiting, folded: it rises a little, leans back and dims. */
function hover(time: number) {
  const progress = (time - FOLD) / 1162;
  const pose: Pose3D = {
    ...STILL,
    y: through(progress, [0, 0.5, 1], [0, -2, 0], accelerateAndStop),
    rotate: through(progress, [0, 0.5, 1], [0, -4, 0], accelerateAndStop),
    scale: through(progress, [0, 1], [1, 0.86], accelerateAndStop),
  };
  return { pose, opacity: through(progress, [0, 1], [1, 0], accelerateAndStop) };
}

/** Pulls back, leaps out of the button and climbs away to the upper right. */
function flight(progress: number) {
  const legs = [0, 0.18, 0.46, 0.74, 1];
  const move = (...values: number[]) => through(progress, legs, values, accelerate);
  const pose: Pose3D = {
    x: move(0, -6, 17.6, 66.9, 117.3),
    y: move(0, 2, -4.9, -38, -109.8),
    scale: move(1, 0.94, 1.1, 0.94, 0.55),
    rotate: move(0, 6, -6, -23, -43),
    tiltX: move(0, 23, 4, -24, -55),
    tiltY: 0,
  };
  return { pose, opacity: through(progress, [0, 0.605, 0.812, 1], [1, 1, 0.92, 0], linear) };
}

/** How long the plane takes to go from its waiting pose to the start of the flight, instead of jumping */
const GATHER = 110;

function planeAt(time: number) {
  if (time < FOLD) return { pose: STILL, turn: foldTurn(time / FOLD), opacity: 1 };
  if (time < TAKE_OFF) return { ...hover(time), turn: STILL };
  const flying = flight((time - TAKE_OFF) / FLIGHT);
  const share = decelerate(clamp01((time - TAKE_OFF) / GATHER));
  if (share === 1) return { ...flying, turn: STILL };
  const waiting = hover(TAKE_OFF);
  const pose = { ...STILL };
  for (const key of Object.keys(pose) as (keyof Pose3D)[]) pose[key] = lerp(waiting.pose[key], flying.pose[key], share);
  return { pose, turn: STILL, opacity: lerp(waiting.opacity, flying.opacity, share) };
}

/** Everything the button shows at `time`, for a button of these sizes. */
export function frameAt(time: number, sizes: Sizes) {
  const done = Math.min(sizes.rest, ICON + sizes.doneLabel + 52.8);
  const sent = time >= DELIVERED;
  const back = time >= RESET;

  // The pill narrows to a small square, widens for the confirmation, then returns to its own width
  let width = tween(time, 70, 350, sizes.rest, SMALL, glide);
  let radius = tween(time, 70, 350, 15, 19, glide);
  if (sent) {
    width = tween(time, DELIVERED, 346, SMALL, done, glide);
    radius = tween(time, DELIVERED, 346, 19, 15, glide);
  }
  if (back) {
    width = tween(time, RESET, 381, done, sizes.rest, glide);
    radius = 15;
  }

  // The label column follows the pill, so the icon stays in the middle of it
  const label = { width: Math.max(0, Math.min(sizes.restLabel, width - SMALL)), x: 0, blur: 0, opacity: 1, textY: 0, textOpacity: 1 };
  if (!sent) {
    label.x = tween(time, 0, 290, 0, -6, settle);
    label.blur = tween(time, 0, 300, 0, 3, quickStart);
    label.opacity = tween(time, 0, 90, 1, 0, decelerate);
  } else {
    const start = back ? RESET : DELIVERED;
    label.textY = tween(time, start, 227, 5, 0, settle);
    label.textOpacity = tween(time, start, 260, 0, 1, quickStart);
    if (back) {
      label.width = sizes.restLabel;
    } else {
      label.width = tween(time, DELIVERED, 346, 0, sizes.doneLabel, glide);
      label.x = tween(time, DELIVERED, 269, -6, 0, settle);
      label.blur = tween(time, DELIVERED, 320, 3, 0, quickStart);
      label.opacity = tween(time, DELIVERED + 98, 190, 0, 1, decelerate);
    }
  }

  // Two strokes the plane draws behind itself; `length` and `offset` are shares of the whole stroke
  const flown = clamp01((time - TAKE_OFF) / FLIGHT);
  const trailLegs = [0, 0.4, 0.7, 1];
  const trail = {
    length: through(flown, trailLegs, [0, 0.16, 0.28, 0], accelerate),
    offset: through(flown, trailLegs, [0, 0, -0.24, -0.97], accelerate),
    opacity: through(flown, trailLegs, [0, 0.5, 0.36, 0], accelerate),
  };

  const check = back ? 0 : tween(time, DELIVERED, 263, 0, 1, settle);
  let plane = planeAt(time);
  if (back) {
    plane = {
      pose: { ...STILL, scale: tween(time, RESET, 200, 0.86, 1, accelerateAndStop) },
      turn: STILL,
      opacity: tween(time, RESET, 200, 0, 1, decelerate),
    };
  }

  return {
    width,
    radius,
    label,
    trail,
    /** 0 inside the button, 1 once the plane is over the page behind it */
    outside: sent ? 0 : clamp01((flown - 0.52) / 0.1),
    fold: back ? 0 : clamp01(time / FOLD),
    plane: sent && !back ? { pose: STILL, turn: STILL, opacity: 0 } : plane,
    check: { drawn: check, opacity: check, scale: lerp(0.65, 1, check), rotate: lerp(-10, 0, check) },
  };
}

/** The soft give of the button under a finger: a spring between its full and its pressed size. */
export function pressSpring() {
  const state = { scale: 1, speed: 0 };
  return {
    state,
    /** Advances by `elapsed` ms and says whether it has come to rest. */
    step(elapsed: number, pressed: boolean): boolean {
      const target = pressed ? 0.961 : 1;
      for (let left = Math.min(elapsed, 64); left > 0; left -= 2) {
        const seconds = Math.min(left, 2) / 1000;
        state.speed += (480 * (target - state.scale) - 26 * state.speed) * seconds;
        state.scale += state.speed * seconds;
      }
      const resting = Math.abs(target - state.scale) < 0.0002 && Math.abs(state.speed) < 0.002;
      if (resting) state.scale = target;
      return resting;
    },
  };
}
