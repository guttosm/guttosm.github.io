import { FRAME, OCCLUDERS, PLATFORM, RUN, type Occluder, type Point } from '../../data/architecture';
import { onGround } from '../../utils/cablePath';

/*
 * The gopher and the puppy that chases it, on a round through the architecture. They are 3D models, rendered once from
 * every side in every step of their run (public/architecture-*.webp): a sheet has a row for each direction, and in it
 * the steps of one stride followed by the character standing still.
 */

/** Of the sheets: directions, from right on the screen and then against the clock, as seen from above. */
const DIRECTIONS = 16;
/** Pixels of the picture for one unit of the models, which are about one unit tall. */
const UNIT = 96;
/** Pixels for one unit on the small sheets, for phones and simple screens. The others have twice as many. */
const SMALL_UNIT = 50;
/** Along the ground, in units of the route a second. */
const SPEED = 130;
/** How tightly they turn, and how high and how far they hop. */
const BEND = 38;
const HOP = { height: 30, reach: 46 };

export interface Character {
  name: 'gopher' | 'puppy';
  /** Steps of one stride on its sheet, and the ground it covers, in units of the model */
  steps: number;
  stride: number;
  /** How far it is behind the first one */
  behind: number;
  /** A cell of the sheet in units of the model, and where in it the character stands */
  cell: { width: number; height: number; x: number; y: number };
}

export const CHARACTERS: readonly Character[] = [
  { name: 'puppy', steps: 12, stride: 1.36, behind: 150, cell: { width: 1.539, height: 1.454, x: 0.765, y: 1.139 } },
  { name: 'gopher', steps: 12, stride: 1.11, behind: 0, cell: { width: 0.986, height: 1.352, x: 0.493, y: 1.156 } },
];

const distanceOf = ([ax, ay]: Point, [bx, by]: Point) => Math.hypot(bx - ax, by - ay);
const mix = ([ax, ay]: Point, [bx, by]: Point, share: number): Point => [ax + (bx - ax) * share, ay + (by - ay) * share];

/** The round as points close together, with its corners cut off in curves, and how far along each of them is. */
const TRACK = (() => {
  const points: Point[] = [];
  RUN.forEach((corner, index) => {
    const [before, after] = [RUN[(index + RUN.length - 1) % RUN.length], RUN[(index + 1) % RUN.length]];
    const [sideIn, sideOut] = [distanceOf(before, corner), distanceOf(corner, after)];
    const bend = Math.min(BEND, sideIn / 2, sideOut / 2);
    const [start, end] = [mix(corner, before, bend / sideIn), mix(corner, after, bend / sideOut)];
    for (let step = 0; step <= 12; step++) points.push(mix(mix(start, corner, step / 12), mix(corner, end, step / 12), step / 12));
  });
  points.push(points[0]);
  const reached = [0];
  points.slice(1).forEach((point, index) => reached.push(reached[index] + distanceOf(points[index], point)));
  return { points, reached, length: reached[reached.length - 1] };
})();

export const ROUND = TRACK.length;

function placeAt(distance: number): Point {
  const at = ((distance % ROUND) + ROUND) % ROUND;
  const next = Math.max(1, TRACK.reached.findIndex((reached) => reached >= at));
  const [from, to] = [TRACK.reached[next - 1], TRACK.reached[next]];
  return mix(TRACK.points[next - 1], TRACK.points[next], (at - from) / (to - from || 1));
}

const onPlatform = ([along, across]: Point) =>
  along > PLATFORM.along[0] && along < PLATFORM.along[1] && across > PLATFORM.across[0] && across < PLATFORM.across[1];

/** Where along the round they cross the edge of the platform. */
const EDGES = (() => {
  const edges: number[] = [];
  for (let at = 0; at < ROUND; at++) if (onPlatform(placeAt(at)) !== onPlatform(placeAt(at + 1))) edges.push(at + 0.5);
  return edges;
})();

/** Where a character is after a distance: its place on the ground, the row of its sheet and how high it is in the air. */
export function runAt(distance: number) {
  const place = placeAt(distance);
  const [behind, ahead] = [placeAt(distance - 9), placeAt(distance + 9)];
  const [along, across] = [ahead[0] - behind[0], ahead[1] - behind[1]];
  const angle = Math.atan2(across - along, along + across) / (2 * Math.PI);
  const direction = ((Math.round(angle * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
  const at = ((distance % ROUND) + ROUND) % ROUND;
  const lift = Math.max(
    0,
    ...EDGES.map((edge) => {
      const off = Math.min(Math.abs(at - edge), ROUND - Math.abs(at - edge)) / HOP.reach;
      return off < 1 ? (1 - off * off) * HOP.height : 0;
    }),
  );
  return { place, direction, lift };
}

/** Whether a part stands between a character and the eye, which looks from below, where `along` grows. */
export function isBehind([along, across]: Point, { middle, half }: Pick<Occluder, 'middle' | 'half'>): boolean {
  const nearer = middle[0] - half[0] >= along || middle[1] + half[1] <= across;
  const farther = middle[0] + half[0] <= along || middle[1] - half[1] >= across;
  if (nearer !== farther) return nearer;
  return middle[0] - middle[1] > along - across;
}

/** Draws both on a canvas that lies over the parts. Undefined where the browser can't. */
export function createRunners(canvas: HTMLCanvasElement, folder: string, onLoaded: () => void) {
  const context = canvas.getContext('2d');
  if (!context) return undefined;

  const occluders = OCCLUDERS.map((occluder) => ({ ...occluder, path: new Path2D(occluder.outline) }));
  // On a small picture they would be too small to see
  const sizeNow = () => UNIT * Math.min(1.7, Math.max(1, 560 / canvas.clientWidth));
  const scaleNow = () => (canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)) / FRAME.width;
  const suffix = sizeNow() * scaleNow() > SMALL_UNIT * 1.1 ? '' : '-small';
  const runners = CHARACTERS.map((character) => {
    const sheet = new Image();
    sheet.decoding = 'async';
    sheet.onload = onLoaded;
    sheet.src = `${folder}-${character.name}${suffix}.webp`;
    return { ...character, sheet };
  });

  const clear = () => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
  };

  /** One moment of the round; standing still, they are where they would be then. */
  const paint = (seconds: number, standing = false) => {
    const scale = scaleNow();
    if (scale === 0) return;
    const [width, height] = [Math.round(FRAME.width * scale), Math.round(FRAME.height * scale)];
    if (canvas.width !== width) [canvas.width, canvas.height] = [width, height];
    clear();
    context.imageSmoothingQuality = 'high';
    const size = sizeNow();

    const visible = runners
      .filter(({ sheet }) => sheet.complete && sheet.naturalWidth > 0)
      .map((runner) => {
        const distance = seconds * SPEED - runner.behind * (size / UNIT);
        return { ...runner, distance, ...runAt(distance) };
      })
      // The one farther away first
      .sort((a, b) => a.place[0] - a.place[1] - (b.place[0] - b.place[1]));

    for (const { sheet, steps, stride, cell, distance, place, direction, lift } of visible) {
      const [x, y] = onGround(...place);
      const [left, top] = [x - cell.x * size, y - cell.y * size - lift];
      const [across, down] = [cell.width * size, cell.height * size];
      context.setTransform(scale, 0, 0, scale, 0, 0);

      // A soft shadow, to the lower right like those of the parts, which fades as the character leaves the ground
      const air = lift / HOP.height;
      const shade = context.createRadialGradient(0, 0, 0, 0, 0, 1);
      shade.addColorStop(0, 'rgb(8 20 48 / 0.42)');
      shade.addColorStop(0.55, 'rgb(8 20 48 / 0.26)');
      shade.addColorStop(1, 'rgb(8 20 48 / 0)');
      context.save();
      context.translate(x + size * 0.07, y + size * 0.03);
      context.scale(size * (0.5 - air * 0.12), size * (0.26 - air * 0.06));
      context.globalAlpha = 1 - air * 0.55;
      context.fillStyle = shade;
      context.beginPath();
      context.arc(0, 0, 1, 0, Math.PI * 2);
      context.fill();
      context.restore();

      const [cellWidth, cellHeight] = [sheet.naturalWidth / (steps + 1), sheet.naturalHeight / DIRECTIONS];
      // The ground runs away from the eye at 45 degrees: a px on the screen is √2 px on it
      const step = standing ? steps : Math.floor((((distance * Math.SQRT2) / (size * stride) % 1) + 1) * steps) % steps;
      context.drawImage(sheet, step * cellWidth, direction * cellHeight, cellWidth, cellHeight, left, top, across, down);

      // What stands in front of it takes its part of the character away again
      context.save();
      context.beginPath();
      context.rect(left, top, across, down + size * 0.2);
      context.clip();
      context.globalCompositeOperation = 'destination-out';
      for (const occluder of occluders) if (isBehind(place, occluder)) context.fill(occluder.path);
      context.restore();
    }
  };

  const dispose = () => {
    for (const { sheet } of runners) sheet.onload = null;
    clear();
  };
  return { paint, dispose };
}
