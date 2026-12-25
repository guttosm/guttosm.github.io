import { describe, expect, it } from 'vitest';
import { spring } from './spring';

describe('spring', () => {
  const { duration, samples } = spring(300, 25);

  it('starts at 0 and ends at exactly 1', () => {
    expect(samples[0]).toBe(0);
    expect(samples.at(-1)).toBe(1);
  });

  it('has a sample every 10 ms until it rests', () => {
    expect(duration).toBe(500);
    expect(samples).toHaveLength(duration / 10 + 1);
  });

  it('follows a real spring: a little past the end, then back', () => {
    // The same spring, one tiny step after another
    let position = 0;
    let speed = 0;
    for (let ms = 0; ms < 100; ms += 0.01) {
      speed += (300 * (1 - position) - 25 * speed) * 0.00001;
      position += speed * 0.00001;
    }
    expect(samples[10]).toBeCloseTo(position, 3);
    expect(Math.max(...samples)).toBeCloseTo(1.038, 3);
  });

  it('goes past the end less with more damping', () => {
    expect(Math.max(...spring(320, 34).samples)).toBeLessThan(1.001);
  });
});
