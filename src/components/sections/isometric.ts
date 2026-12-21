/** Pixels per unit of the isometric pictures. */
export const UNIT = 22;
export type Point = readonly [x: number, y: number, z?: number];

/** Isometric projection: x runs down to the right, y down to the left, z up. */
export const project = ([x, y, z = 0]: Point) => [(x - y) * 0.866 * UNIT, (x + y) * 0.5 * UNIT - z * UNIT] as const;
export const points = (...corners: Point[]) =>
  corners.map((corner) => project(corner).map((n) => n.toFixed(1)).join()).join(' ');

const PLANES = {
  /** Lying flat: u along x, v along y */
  top: [0.866, 0.5, -0.866, 0.5],
  /** Upright, facing down-left: u along x, v down */
  left: [0.866, 0.5, 0, 1],
  /** Upright, facing down-right: u against y, v down */
  right: [0.866, -0.5, 0, 1],
} as const;
export type Plane = keyof typeof PLANES;

/** Places flat artwork, drawn in units, on a plane of the picture. */
export const onPlane = (plane: Plane, at: Point) =>
  `matrix(${[...PLANES[plane].map((n) => n * UNIT), ...project(at)].map((n) => n.toFixed(3)).join(' ')})`;
