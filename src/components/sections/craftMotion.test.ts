import { describe, expect, it } from 'vitest';
import { badgeAt, frameAt, type Sizes } from './craftMotion';

const wide: Sizes = {
  stage: 827,
  stack: { middle: 358, height: 684 },
  fit: 1.1,
  sheet: { top: 110, width: 760, height: 551, radius: 48 },
};
const phone: Sizes = {
  stage: 771,
  stack: { middle: 322, height: 612 },
  fit: 0.65,
  sheet: { top: 64, width: 350, height: 636, radius: 34 },
};

/** Where a point of the turned plate ends up: applies the transform list to it, as the browser would. */
function onScreen(transform: string, x: number, y: number) {
  let point = [x, y, 0];
  for (const [, name, list] of [...transform.matchAll(/(\w+)\(([^)]*)\)/g)].reverse()) {
    const [a, b = 0, c = 0] = list.split(',').map(parseFloat);
    const [px, py, pz] = point;
    const [sin, cos] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
    if (name === 'translateZ') point = [px, py, pz + a];
    if (name === 'translate3d') point = [px + a, py + b, pz + c];
    if (name === 'scale') point = [px * a, py * b, pz];
    if (name === 'rotateZ') point = [px * cos - py * sin, px * sin + py * cos, pz];
    if (name === 'rotateX') point = [px, py * cos - pz * sin, py * sin + pz * cos];
  }
  return point;
}

describe('frameAt', () => {
  it.each([
    ['a wide screen', wide],
    ['a phone', phone],
  ])('lands the turned plate exactly on the sheet on %s', (_, sizes) => {
    const { fit, sheet, stack } = sizes;
    const frame = frameAt(0.82, sizes).stack;
    // The stack is tilted 58 degrees and turned 42, and its middle is 150 below the middle of its room
    const place = (x: number, y: number) => {
      const [left, down, near] = onScreen('rotateX(58deg) rotateZ(-42deg) ' + frame['--turning'], x, y);
      expect(near).toBeCloseTo(0, 0);
      return [left * fit, stack.middle + parseFloat(frame['--lift']) + (150 + down) * fit];
    };
    const corners = [place(-200, -145), place(200, 145)];
    const [across, along] = [0, 1].map((axis) => corners.map((corner) => corner[axis]).sort((a, b) => a - b));

    expect(across[0]).toBeCloseTo(-sheet.width / 2, 0);
    expect(across[1]).toBeCloseTo(sheet.width / 2, 0);
    expect(along[0]).toBeCloseTo(sheet.top, 0);
    expect(along[1]).toBeCloseTo(sheet.top + sheet.height, 0);
  });

  it('opens the block before the plate turns, and shows the details only on the sheet', () => {
    const at = (p: number) => {
      const { stack, points, sheet } = frameAt(p, wide);
      return [stack['--open'], points['--shown'], stack['--drawing'], sheet['--landed'], sheet['--details']].map(Number);
    };

    // Open, the points, the drawing on the top plate, the sheet and what is on it
    expect(at(0)).toEqual([0, 1, 1, 0, 0]);
    expect(at(0.5)).toEqual([1, 1, 1, 0, 0]);
    expect(at(0.81)).toEqual([1, 0, 0, 0, 0]);
    expect(at(1)).toEqual([1, 0, 0, 1, 1]);
  });
});

describe('badgeAt', () => {
  it('does not hesitate around one point', () => {
    expect(badgeAt(0.81, false)).toBe(false);
    expect(badgeAt(0.82, false)).toBe(true);
    expect(badgeAt(0.8, true)).toBe(true);
    expect(badgeAt(0.78, true)).toBe(false);
  });
});
