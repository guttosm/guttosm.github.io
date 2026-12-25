import { describe, expect, it } from 'vitest';
import { OCCLUDERS, PLATFORM } from '../../data/architecture';
import { onGround } from '../../utils/cablePath';
import { isBehind, ROUND, runAt } from './architectureRunners';

const everywhere = Array.from({ length: Math.floor(ROUND) }, (_, distance) => ({ distance, ...runAt(distance) }));

describe('the round of the gopher and the puppy', () => {
  it('has no jumps, and closes', () => {
    everywhere.forEach(({ distance, place, lift }) => {
      const next = runAt(distance + 1);
      expect(Math.hypot(next.place[0] - place[0], next.place[1] - place[1])).toBeLessThan(1.05);
      expect(Math.abs(next.lift - lift)).toBeLessThan(2);
    });
    expect(runAt(ROUND + 5)).toEqual(runAt(5));
  });

  it('does not lead through the parts', () => {
    everywhere.forEach(({ place: [along, across] }) => {
      OCCLUDERS.slice(0, -2).forEach(({ middle, half }) => {
        expect(Math.abs(along - middle[0]) < half[0] + 20 && Math.abs(across - middle[1]) < half[1] + 20).toBe(false);
      });
    });
  });

  it('turns them to where they are going', () => {
    everywhere.forEach(({ distance, place, direction }) => {
      const [fromX, fromY] = onGround(...place);
      const [toX, toY] = onGround(...runAt(distance + 4).place);
      const angle = (direction / 16) * 2 * Math.PI;
      // The picture is flatter than the ground, so only the side has to be right
      expect(Math.cos(angle) * (toX - fromX) + Math.sin(angle) * (fromY - toY)).toBeGreaterThan(0);
    });
  });

  it('lets them hop where they cross the edge of the platform, and nowhere else', () => {
    const inside = ([along, across]: readonly [number, number]) =>
      along > PLATFORM.along[0] && along < PLATFORM.along[1] && across > PLATFORM.across[0] && across < PLATFORM.across[1];
    const edges = everywhere.filter(({ distance, place }) => inside(place) !== inside(runAt(distance + 1).place));
    expect(edges).toHaveLength(4);
    edges.forEach(({ lift }) => expect(lift).toBeGreaterThan(25));
    expect(everywhere.filter(({ lift }) => lift > 0).length).toBeLessThan(ROUND / 5);
  });

  it('knows what stands in front of them', () => {
    const part = { middle: [100, 0], half: [10, 10] } as const;
    expect(isBehind([50, 0], { middle: [...part.middle], half: [...part.half] })).toBe(true);
    expect(isBehind([150, 0], { middle: [...part.middle], half: [...part.half] })).toBe(false);
    expect(isBehind([100, 50], { middle: [...part.middle], half: [...part.half] })).toBe(true);
    expect(isBehind([100, -50], { middle: [...part.middle], half: [...part.half] })).toBe(false);
  });
});
