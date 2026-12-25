import { play, sway } from './sway';

/*
 * How something on a strap drops into its frame and is pulled up again. It falls freely until the strap
 * catches it, goes up once more, and from the catch on it sways. A picture and its live 3D version both
 * follow this, like the sway itself.
 *
 * Heights are parts of the frame's height, down is positive and 0 is at rest. Times are in ms.
 */

/** One way, down or up, from where it was and as fast as it was going. */
export interface Hang {
  down: boolean;
  since: number;
  from: number;
  speed: number;
  swaysFrom: number;
}

/** High enough that nothing shows below the frame's top edge. */
const TOP = -0.9;
const FALL_MS = 480;
const GRAVITY = (-2 * TOP) / FALL_MS ** 2;
export const PULL_MS = 350;

/** The taut strap: a stiff spring that gives about 4.5% of the frame's height, and returns a fifth of the speed. */
const TAUT = { rate: 0.043, damping: 0.022 };
const TAUT_MS = Math.PI / TAUT.rate;
const BOUNCE = Math.exp(-TAUT.damping * TAUT_MS);
/** How fast a movement dies away without a bounce. */
const SOFT = 0.025;
const SETTLE_MS = 600;

/** Out of sight, waiting to be sent down. */
export const AWAY: Hang = { down: false, since: 0, from: TOP, speed: 0, swaysFrom: Infinity };
export const AT_REST: Hang = { ...AWAY, down: true, from: 0 };

const dieAway = (from: number, speed: number, ms: number) => (from + (speed + from * SOFT) * ms) * Math.exp(-SOFT * ms);

/** When the strap catches it, and how fast it falls by then. */
const caught = ({ from, speed }: Hang) => {
  const impact = Math.sqrt(speed ** 2 - 2 * GRAVITY * Math.min(0, from));
  return { ms: from < 0 ? (impact - speed) / GRAVITY : 0, impact };
};

function fall(hang: Hang, ms: number): number {
  const { from, speed } = hang;
  // Sent down again with the strap still stretched
  if (from > 0) return dieAway(from, speed, ms);
  const { ms: caughtMs, impact } = caught(hang);
  if (ms < caughtMs) return from + speed * ms + (GRAVITY * ms ** 2) / 2;

  const taut = ms - caughtMs;
  if (taut < TAUT_MS) return (impact / TAUT.rate) * Math.exp(-TAUT.damping * taut) * Math.sin(TAUT.rate * taut);

  // The strap is loose for a moment, and then takes the rest
  const up = taut - TAUT_MS;
  const upSpeed = impact * BOUNCE;
  const upMs = (2 * upSpeed) / GRAVITY;
  return up < upMs ? (GRAVITY * up ** 2) / 2 - upSpeed * up : dieAway(0, upSpeed, up - upMs);
}

const pull = ({ from, speed }: Hang, ms: number) =>
  ms < PULL_MS ? Math.max(TOP, from + dieAway(0, speed, ms) + (TOP - from) * (ms / PULL_MS) ** 2) : TOP;

/** How far below its place it is at `now`. */
export const dropAt = (hang: Hang, now: number) => (hang.down ? fall : pull)(hang, now - hang.since);

/** Sends it down or up from wherever it is. */
export function turn(hang: Hang, down: boolean, now: number): Hang {
  const from = dropAt(hang, now);
  const speed = (dropAt(hang, now + 1) - dropAt(hang, now - 1)) / 2;
  const next: Hang = {
    down,
    since: now,
    from,
    // Let go on its way up, it doesn't fly past the top
    speed: down ? Math.max(speed, -Math.sqrt(2 * GRAVITY * (from - TOP))) : speed,
    swaysFrom: hang.swaysFrom,
  };
  // If it still sways it keeps doing that, or the angle would jump
  if (down && now < hang.swaysFrom) next.swaysFrom = now + caught(next).ms;
  return next;
}

/** Moves and sways an element along, off the main thread. Returns what stops it. */
export function follow(element: HTMLElement, hang: Hang): () => void {
  const duration = hang.down ? caught(hang).ms + SETTLE_MS : PULL_MS;
  const steps = Math.ceil(duration / 6);
  const translate = Array.from({ length: steps + 1 }, (_, i) => {
    const y = dropAt(hang, hang.since + (i / steps) * duration);
    return `0 ${(y * 100).toFixed(3)}%`;
  });
  const stops = [play(element, hang.since, { translate }, { duration, fill: 'both' }), sway(element, hang.swaysFrom)];
  return () => stops.forEach((stop) => stop());
}
