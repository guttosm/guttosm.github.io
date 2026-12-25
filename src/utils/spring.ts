/*
 * A spring let go from rest, sampled for Web Animations: from 0 it moves to 1, a little past it, and back.
 */

const SAMPLE_MS = 10;
const CHECK_MS = 50;

export interface Spring {
  /** Until it is at rest, in ms. */
  duration: number;
  /** How far it is at evenly spaced moments: starts at 0, ends at 1. */
  samples: readonly number[];
}

/** Only for springs that swing past their end: damping below 2 * sqrt(stiffness). The mass is 1. */
export function spring(stiffness: number, damping: number): Spring {
  const decay = damping / 2;
  const pace = Math.sqrt(stiffness - decay ** 2);
  const left = (ms: number) => {
    const angle = (pace * ms) / 1000;
    return Math.exp((-decay * ms) / 1000) * (Math.cos(angle) + (decay / pace) * Math.sin(angle));
  };
  const speed = (ms: number) =>
    (stiffness / pace) * Math.exp((-decay * ms) / 1000) * Math.sin((pace * ms) / 1000);

  let duration = CHECK_MS;
  while (Math.abs(left(duration)) > 0.005 || Math.abs(speed(duration)) > 0.02) duration += CHECK_MS;

  const samples = Array.from({ length: duration / SAMPLE_MS }, (_, i) => 1 - left(i * SAMPLE_MS));
  return { duration, samples: [...samples, 1] };
}
