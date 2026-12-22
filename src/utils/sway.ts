/*
 * How something hanging sways by itself: it swings in, and never quite stops. A picture and its live 3D
 * version both follow it from the same moment, so one can take over from the other mid-swing.
 */

const PERIOD_MS = 4200;
const SWING_IN_MS = 6000;

const steady = (ms: number) => 1.6 * Math.sin((ms / PERIOD_MS) * Math.PI * 2);
const swingIn = (ms: number) =>
  ms < SWING_IN_MS ? 9 * Math.exp(-ms / 1300) * (1 - ms / SWING_IN_MS) * Math.sin((ms / 2100) * Math.PI * 2) : 0;

/** The angle in degrees, clockwise, `ms` after it started. */
export const swayAngle = (ms: number) => steady(ms) + swingIn(ms);

const samples = (angle: (ms: number) => number, duration: number) =>
  Array.from({ length: 81 }, (_, i) => `rotate(${angle((i / 80) * duration).toFixed(3)}deg)`);

/** Sways an element around its transform origin, off the main thread. Returns what stops it. */
export function sway(element: HTMLElement, startedAt: number): () => void {
  // jsdom has no animations
  if (typeof element.animate !== 'function') return () => {};
  const animations = [
    element.animate({ transform: samples(steady, PERIOD_MS) }, { duration: PERIOD_MS, iterations: Infinity }),
    element.animate({ transform: samples(swingIn, SWING_IN_MS) }, { duration: SWING_IN_MS, composite: 'add' }),
  ];
  animations.forEach((animation) => {
    animation.startTime = startedAt;
  });
  return () => animations.forEach((animation) => animation.cancel());
}
