import type { Point } from '../data/architecture';

/** How steep the drawing's two ground directions are. */
const SLOPE = 0.55;

/** Unit vector from one point to another, and how far apart they are. */
function toward([ax, ay]: Point, [bx, by]: Point): readonly [x: number, y: number, length: number] {
  const length = Math.hypot(bx - ax, by - ay) || 1;
  return [(bx - ax) / length, (by - ay) / length, length];
}

/** An SVG path along the points, with every corner rounded. */
export function roundedLine(points: readonly Point[], bend = 16): string {
  return points
    .map((point, index) => {
      if (index === 0) return `M${point}`;
      if (index === points.length - 1) return `L${point}`;
      const [x, y] = point;
      const [ax, ay, before] = toward(point, points[index - 1]);
      const [bx, by, after] = toward(point, points[index + 1]);
      const radius = Math.min(bend, before / 2, after / 2);
      return `L${x + ax * radius} ${y + ay * radius}Q${point} ${x + bx * radius} ${y + by * radius}`;
    })
    .join('');
}

/** The same, closed: it starts halfway along the first side, so the first corner is rounded too. */
export function roundedArea(corners: readonly Point[], bend: number): string {
  const start = between(corners[0], corners[1], 0.5);
  return `${roundedLine([start, ...corners.slice(1), corners[0], start], bend)}Z`;
}

export const between = ([ax, ay]: Point, [bx, by]: Point, share: number): Point => [
  ax + (bx - ax) * share,
  ay + (by - ay) * share,
];

/** Points at even distances along a path of absolute M, L, H, V, Q, C and S commands, and its length. */
export function tracePath(path: string, spacing: number): { length: number; track: Point[] } {
  const corners: Point[] = [];
  let at: Point = [0, 0];
  let handle: Point = at;
  for (const [, command, numbers] of path.matchAll(/([MLHVQCS])([^A-Za-z]*)/g)) {
    const values = (numbers.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    const size = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, S: 4 }[command] ?? 2;
    for (let index = 0; index < values.length; index += size) {
      const step = values.slice(index, index + size);
      if (command === 'H') step.push(at[1]);
      if (command === 'V') step.unshift(at[0]);
      // An S goes on in the direction in which the curve before it ended
      if (command === 'S') step.unshift(2 * at[0] - handle[0], 2 * at[1] - handle[1]);
      const curve = [at, ...Array.from({ length: step.length / 2 }, (_, pair): Point => [step[pair * 2], step[pair * 2 + 1]])];
      const pieces = curve.length > 2 ? 16 : 1;
      if (command === 'M') corners.push(curve[1]);
      else for (let piece = 1; piece <= pieces; piece++) corners.push(onCurve(curve, piece / pieces));
      at = curve[curve.length - 1];
      handle = curve.length === 4 ? curve[2] : at;
    }
  }
  const reached = [0];
  corners.slice(1).forEach((corner, index) => reached.push(reached[index] + Math.hypot(corner[0] - corners[index][0], corner[1] - corners[index][1])));
  const length = reached[reached.length - 1];
  const steps = Math.max(2, Math.ceil(length / spacing));
  let side = 1;
  const track = Array.from({ length: steps + 1 }, (_, step) => {
    const distance = (length * step) / steps;
    while (side < corners.length - 1 && reached[side] < distance) side++;
    return between(corners[side - 1], corners[side], (distance - reached[side - 1]) / (reached[side] - reached[side - 1] || 1));
  });
  return { length, track };
}

/** A point on a line or a Bézier curve, by de Casteljau. */
function onCurve(points: readonly Point[], share: number): Point {
  if (points.length === 1) return points[0];
  return onCurve(points.slice(1).map((point, index) => between(points[index], point, share)), share);
}

/** A place on the ground: `along` runs down to the right, `across` up to the right. */
export const onGround = (along: number, across: number): Point => [along + across, SLOPE * (along - across)];

/** The four corners of a rectangle on the ground, from the left one clockwise. */
export const groundArea = (along: Point, across: Point): readonly [Point, Point, Point, Point] => [
  onGround(along[0], across[0]),
  onGround(along[0], across[1]),
  onGround(along[1], across[1]),
  onGround(along[1], across[0]),
];

/** The head of an arrow that lies on the ground, so it has the same perspective as the parts. */
export function arrowHead(points: readonly Point[]): string {
  const tip = points[points.length - 1];
  const [x, y] = tip;
  const [ux, uy] = toward(points[points.length - 2], tip);
  const [vx, vy] = toward([0, 0], [1, Math.abs(ux) < 0.1 ? -SLOPE : -SLOPE * Math.sign(ux * uy)]);
  const [long, wide] = [21, 9.5];
  const [backX, backY] = [x - ux * long, y - uy * long];
  return (
    `M${x} ${y}L${backX + vx * wide} ${backY + vy * wide}` +
    `L${backX + ux * 5} ${backY + uy * 5}L${backX - vx * wide} ${backY - vy * wide}Z`
  );
}

/** The points of an arrow's line, which stops inside its head. */
export function arrowBody(points: readonly Point[]): readonly Point[] {
  const [x, y] = points[points.length - 1];
  const [ux, uy] = toward(points[points.length - 2], [x, y]);
  return [...points.slice(0, -1), [x - ux * 14, y - uy * 14]];
}
