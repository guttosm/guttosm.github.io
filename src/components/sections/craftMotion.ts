/*
 * The story the scroll tells on the contact page: the closed block opens, then its top plate rises, turns to the
 * visitor and becomes the sheet with the contact details. Everything follows from how far the scroll is, 0 to 1.
 */

/** In pixels from the top of the pinned stage, except `fit`. */
export interface Sizes {
  stage: number;
  /** The room of the stack */
  stack: { middle: number; height: number };
  /** How much its plates are scaled to fit that room */
  fit: number;
  sheet: { top: number; width: number; height: number; radius: number };
}

/** How the stack is drawn: see LayerStack.css. */
const PLATE = { width: 400, height: 290, radius: 30 };
const GAP = 150;
const CORNER = 42;
const TILT = 58;
const SIN = Math.sin((TILT * Math.PI) / 180);
const COS = Math.cos((TILT * Math.PI) / 180);
/** From the middle of the stack's room to the lowest corner of the open stack, and to its highest one with some air */
const LOWEST = 300;
const HIGHEST = 330;

const share = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));
const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** The plate that is lit and explained, from the bottom up. */
export const readingAt = (p: number) => (p < 0.2 ? 0 : p < 0.36 ? 1 : 2);

/** The sheet can be used. */
export const readyAt = (p: number) => p > 0.88;

/** The badge comes down once the plate has turned, and goes up a little earlier, so it never hesitates in between. */
export const badgeAt = (p: number, down: boolean) => p >= (down ? 0.79 : 0.82);

/** One moment of the story: the custom properties that Craft.css draws each part of the stage with. */
export function frameAt(p: number, { stage, stack, fit, sheet }: Sizes) {
  const open = share(p, 0.04, 0.46);
  const turn = ease(share(p, 0.6, 0.82));

  // The whole stack goes along to where the sheet is. First the closed block is at the top, close to its heading.
  const toSheet = (sheet.top + sheet.height / 2 - stack.middle) * turn ** 3;
  const spare = Math.max(0, stack.height / 2 - HIGHEST * fit);
  const lift = toSheet - ((GAP + 60) * fit + spare) * (1 - ease(share(p, 0, 0.3)));

  // The lower plates go down, until their lowest corner is in sight below the sheet
  const below = Math.min(220 * fit, Math.max(0, stage - sheet.top - sheet.height - 24));
  const floor = ((LOWEST - (sheet.height / 2 + below) / fit) / SIN) * turn;

  // Undoing the corner and the tilt turns the plate to the visitor. The move that follows is then in the visitor's own
  // directions: to the middle of the stack's room, at the size of the sheet. A sheet that is taller than wide gets the
  // plate on its side.
  const upright = sheet.height > sheet.width;
  const [width, height] = upright ? [sheet.height, sheet.width] : [sheet.width, sheet.height];
  const grown = turn ** 2;
  const z = mix(2 * GAP * open + 40 * ease(share(p, 0.56, 0.64)), 2 * GAP, turn);
  const plate = [
    `translateZ(${z.toFixed(2)}px)`,
    `rotateZ(${(CORNER * turn).toFixed(3)}deg)`,
    `rotateX(${(-TILT * turn).toFixed(3)}deg)`,
    `translate3d(0, ${((2 * GAP * SIN - GAP) * turn).toFixed(2)}px, ${(-2 * GAP * COS * turn).toFixed(2)}px)`,
    `rotateZ(${((upright ? -90 : 0) * turn).toFixed(3)}deg)`,
    `scale(${mix(1, width / PLATE.width / fit, grown).toFixed(4)}, ${mix(1, height / PLATE.height / fit, grown).toFixed(4)})`,
  ].join(' ');
  // Its corners end as round as the sheet's, whatever the scale
  const corner = (scaled: number) => mix(PLATE.radius, sheet.radius / scaled, grown).toFixed(2) + 'px';

  // Now the plate has exactly the place, shape and glow of the sheet, so one simply takes over from the other
  const landed = p < 0.82 ? '0' : '1';

  return {
    stack: {
      '--open': open.toFixed(4),
      '--lift': lift.toFixed(2) + 'px',
      '--floor': floor.toFixed(2) + 'px',
      '--turning': plate,
      '--corners': `${corner(width / PLATE.width)} / ${corner(height / PLATE.height)}`,
      '--drawing': (1 - share(turn, 0.55, 0.95)).toFixed(3),
      '--landed': landed,
    },
    points: { '--shown': (1 - share(p, 0.56, 0.64)).toFixed(3) },
    sheet: {
      '--landed': landed,
      '--grown': ((width / PLATE.width + height / PLATE.height) / 2).toFixed(3),
      '--details': share(p, 0.83, 0.88).toFixed(3),
    },
  };
}
