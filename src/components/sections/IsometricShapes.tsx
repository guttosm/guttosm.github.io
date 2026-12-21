import type { ReactNode } from 'react';
import { onPlane, points, project, UNIT, type Plane, type Point } from './isometric';

/** Shading shared by the round shapes; rendered once in the picture. */
export function IsoDefs() {
  return (
    <defs>
      <linearGradient id="iso-round" x1="0" x2="1">
        <stop offset="0" stopColor="#0a0f24" stopOpacity="0.28" />
        <stop offset="0.28" stopColor="#ffffff" stopOpacity="0.42" />
        <stop offset="0.6" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="1" stopColor="#0a0f24" stopOpacity="0.42" />
      </linearGradient>
      <radialGradient id="iso-ball" cx="0.35" cy="0.28" r="0.8">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
        <stop offset="0.4" stopColor="#ffffff" stopOpacity="0.1" />
        <stop offset="1" stopColor="#0a0f24" stopOpacity="0.5" />
      </radialGradient>
    </defs>
  );
}

/** Flat artwork on a plane of the picture, drawn in units from the given corner. */
export function Art({ on, at, children }: { on: Plane; at: Point; children: ReactNode }) {
  return (
    <g className="iso-art" transform={onPlane(on, at)}>
      {children}
    </g>
  );
}

/** A logo from public/technology-icons, `size` units wide, for use inside Art. */
export function Logo({ name, x = 0, y = 0, size }: { name: string; x?: number; y?: number; size: number }) {
  return <image href={`${import.meta.env.BASE_URL}technology-icons/${name}.svg`} x={x} y={y} width={size} height={size} />;
}

interface BoxProps {
  at: Point;
  size: readonly [width: number, depth: number, height: number];
  className?: string;
}

export function Box({ at: [x, y, z = 0], size: [w, d, h], className }: BoxProps) {
  const top = z + h;
  return (
    <g className={className}>
      <polygon className="iso-left" points={points([x, y + d, z], [x + w, y + d, z], [x + w, y + d, top], [x, y + d, top])} />
      <polygon className="iso-right" points={points([x + w, y, z], [x + w, y + d, z], [x + w, y + d, top], [x + w, y, top])} />
      <polygon className="iso-top" points={points([x, y, top], [x + w, y, top], [x + w, y + d, top], [x, y + d, top])} />
    </g>
  );
}

interface RoundProps {
  /** Centre of the base */
  at: Point;
  radius: number;
  height: number;
  className?: string;
}

/** An upright prism with a regular polygon as its base. */
export function Prism({ at: [x, y, z = 0], radius, height, sides, className }: RoundProps & { sides: number }) {
  const corner = (index: number, up: number): Point => {
    const angle = (index / sides) * Math.PI * 2;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle), up];
  };
  const all = Array.from({ length: sides }, (_, index) => index);
  return (
    <g className={className}>
      {all.map((index) => {
        const facing = ((index + 0.5) / sides) * Math.PI * 2;
        const [right, left] = [Math.cos(facing), Math.sin(facing)];
        if (right + left <= 0.01) return null;
        const shade = Math.abs(right - left) < 0.5 ? 'iso-mid' : right > left ? 'iso-right' : 'iso-left';
        return (
          <polygon
            key={index}
            className={shade}
            points={points(corner(index, z), corner(index + 1, z), corner(index + 1, z + height), corner(index, z + height))}
          />
        );
      })}
      <polygon className="iso-top" points={points(...all.map((index) => corner(index, z + height)))} />
    </g>
  );
}

/** A cylinder, or a cone cut short when the top has its own radius. */
export function Cylinder({ at, radius, topRadius = radius, height, className }: RoundProps & { topRadius?: number }) {
  const [cx, bottom] = project(at);
  const top = bottom - height * UNIT;
  const [rx, ry, topX, topY] = [radius * 1.2247, radius * 0.7071, topRadius * 1.2247, topRadius * 0.7071].map((n) => n * UNIT);
  const side = `M${cx - rx} ${bottom}A${rx} ${ry} 0 0 0 ${cx + rx} ${bottom}L${cx + topX} ${top}H${cx - topX}Z`;
  return (
    <g className={className}>
      <path className="iso-left" d={side} />
      <path d={side} fill="url(#iso-round)" />
      <ellipse className="iso-top" cx={cx} cy={top} rx={topX} ry={topY} />
    </g>
  );
}

/** A ball resting on a point. */
export function Ball({ at, radius, className }: { at: Point; radius: number; className?: string }) {
  const [cx, bottom] = project(at);
  const r = radius * UNIT;
  return (
    <g className={className}>
      <circle className="iso-left" cx={cx} cy={bottom - r} r={r} />
      <circle cx={cx} cy={bottom - r} r={r} fill="url(#iso-ball)" />
    </g>
  );
}

interface SlabProps {
  /** Origin of the outline, on its back face */
  at: Point;
  depth: number;
  /** Outline in units: x along the picture's x axis, negative y up */
  d: string;
  /** Artwork on the front */
  children?: ReactNode;
}

/** An outline cut from thick board, standing up and facing down-left. */
export function Slab({ at: [x, y, z = 0], depth, d, children }: SlabProps) {
  const layers = Math.ceil(depth * UNIT * 0.8);
  return (
    <g>
      {Array.from({ length: layers }, (_, layer) => (
        <Art key={layer} on="left" at={[x, y + (depth * layer) / layers, z]}>
          <path className="iso-edge" d={d} />
        </Art>
      ))}
      <Art on="left" at={[x, y + depth, z]}>
        <path className="iso-front" d={d} />
        {children}
      </Art>
    </g>
  );
}
