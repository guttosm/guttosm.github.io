import { describe, expect, it } from 'vitest';
import { AT_REST, AWAY, dropAt, type Hang, PULL_MS, turn } from './drop';
import { swayAngle } from './sway';

const START = 5000;
const every = (hang: Hang, ms: number) => Array.from({ length: ms + 1 }, (_, i) => dropAt(hang, hang.since + i));
/** The largest change from one ms to the next. The fall ends at less than 0.004 a ms. */
const largestStep = (heights: number[]) => Math.max(...heights.slice(1).map((y, i) => Math.abs(y - heights[i])));

describe('drop', () => {
  const fall = turn(AWAY, true, START);

  it('falls, stretches the strap a little, bounces once and settles', () => {
    const heights = every(fall, 2000);
    expect(heights[0]).toBe(AWAY.from);
    const caught = heights.findIndex((y) => y > 0);
    expect(caught).toBeGreaterThan(420);
    expect(caught).toBeLessThanOrEqual(481);
    expect(Math.max(...heights)).toBeGreaterThan(0.04);
    expect(Math.max(...heights)).toBeLessThan(0.05);
    const bounce = Math.min(...heights.slice(caught));
    expect(bounce).toBeLessThan(-0.02);
    expect(bounce).toBeGreaterThan(-0.05);
    heights.slice(1200).forEach((y) => expect(Math.abs(y)).toBeLessThan(0.0005));
    expect(largestStep(heights)).toBeLessThan(0.004);
  });

  it('sways only once the strap has caught it', () => {
    expect(fall.swaysFrom).toBeCloseTo(START + 480);
    expect(swayAngle(-1)).toBe(0);
  });

  it('swings far to the right only, away from the details on its left', () => {
    const angles = Array.from({ length: 10_000 }, (_, ms) => swayAngle(ms));
    // Clockwise is to the left
    expect(Math.min(...angles)).toBeLessThan(-6);
    expect(Math.max(...angles)).toBeLessThan(2);
  });

  it('is pulled up out of sight, faster and faster', () => {
    const heights = every(turn(fall, false, START + 5000), PULL_MS);
    expect(heights[0]).toBeCloseTo(0);
    expect(heights[PULL_MS / 2]).toBeGreaterThan(-0.3);
    expect(heights[PULL_MS]).toBe(AWAY.from);
  });

  it('turns around anywhere without a jump', () => {
    for (let ms = 1; ms < 1200; ms += 7) {
      const pull = turn(fall, false, START + ms);
      const pulled = every(pull, PULL_MS);
      expect(pull.from).toBe(dropAt(fall, START + ms));
      expect(largestStep(pulled)).toBeLessThan(0.0065);
      expect(Math.max(...pulled)).toBeLessThan(0.06);

      for (const later of [3, 60, 200, 340]) {
        const again = turn(pull, true, pull.since + later);
        const heights = every(again, 1700);
        expect(heights[0]).toBeCloseTo(dropAt(pull, again.since));
        expect(largestStep(heights)).toBeLessThan(0.0065);
        // Never past the top, and it comes to rest
        expect(Math.min(...heights)).toBeGreaterThan(AWAY.from - 0.001);
        expect(heights[1700]).toBeCloseTo(0);
        // What already sways goes on with it
        if (pull.since > fall.swaysFrom) expect(again.swaysFrom).toBe(fall.swaysFrom);
      }
    }
  });

  it('stays where it hangs', () => {
    expect(every(turn(AT_REST, true, START), 100).every((y) => y === 0)).toBe(true);
  });
});
