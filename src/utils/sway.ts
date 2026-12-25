/*
 * How something hanging sways by itself: it swings in, and never quite stops. A picture and its live 3D
 * version both follow it from the same moment, so one can take over from the other mid-swing.
 */

const PERIOD_MS = 4200;
const SWING_IN_MS = 6000;

// It goes to the right first: beside a hanging badge, the contact details are on its left
const steady = (ms: number) => -1.6 * Math.sin((ms / PERIOD_MS) * Math.PI * 2);
const swingIn = (ms: number) =>
  ms < SWING_IN_MS ? -9 * Math.exp(-ms / 1300) * (1 - ms / SWING_IN_MS) * Math.sin((ms / 2100) * Math.PI * 2) : 0;

/** The angle in degrees, clockwise, `ms` after it started. Before that it hangs straight. */
export const swayAngle = (ms: number) => (ms < 0 ? 0 : steady(ms) + swingIn(ms));

/** Plays keyframes off the main thread, from a moment in performance.now() time. Returns what stops them. */
export function play(element: HTMLElement, startedAt: number, keyframes: PropertyIndexedKeyframes, options: KeyframeAnimationOptions) {
  // jsdom has no animations
  if (typeof element.animate !== 'function') return () => {};
  const animation = element.animate(keyframes, options);
  animation.startTime = startedAt;
  return () => animation.cancel();
}

const samples = (angle: (ms: number) => number, duration: number) =>
  Array.from({ length: 81 }, (_, i) => `rotate(${angle((i / 80) * duration).toFixed(3)}deg)`);

/** Sways an element around its transform origin. Returns what stops it. */
export function sway(element: HTMLElement, startedAt: number): () => void {
  const stops = [
    play(element, startedAt, { transform: samples(steady, PERIOD_MS) }, { duration: PERIOD_MS, iterations: Infinity }),
    play(element, startedAt, { transform: samples(swingIn, SWING_IN_MS) }, { duration: SWING_IN_MS, composite: 'add' }),
  ];
  return () => stops.forEach((stop) => stop());
}
