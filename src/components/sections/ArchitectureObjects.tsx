import type { CSSProperties, ReactNode } from 'react';
import { points, project, UNIT, type Point } from './isometric';
import { Art, Ball, Box, Cylinder, Logo, Prism, Slab } from './IsometricShapes';

/*
 * The things in the architecture picture. Each one is drawn as what it does: a gate for the ingress,
 * a bucket for S3, shipping containers for the image registry.
 */

interface ObjectProps {
  at: Point;
}

const SPLIT = 'M-.5 0H-.05M-.05 0L.4 -.42M-.05 0H.5M-.05 0L.4 .42';
const SPLIT_HEADS = 'M.2 -.42H.4V-.22M.38 -.13L.5 0L.38 .13M.2 .42H.4V.22';

/** Status lights in a row. */
const lights = (count: number, x: number, y: number, step: number) =>
  Array.from({ length: count }, (_, index) => <circle key={index} className="iso-light" cx={x + index * step} cy={y} r="0.055" />);

/** Horizontal cooling slots. */
const slots = (count: number, x: number, y: number, width: number, step = 0.13) => (
  <path className="iso-slot" d={Array.from({ length: count }, (_, index) => `M${x} ${y + index * step}h${width}`).join('')} />
);

/** An AWS service of the region: its object on a plinth in the service's own colour. */
export function Plinth({ at: [x, y], color, children }: ObjectProps & { color: string; children: ReactNode }) {
  return (
    <g style={{ '--accent': color } as CSSProperties}>
      <Box at={[x, y]} size={[2, 2, 0.22]} className="iso-plinth" />
      <Box at={[x + 0.12, y + 0.12, 0.22]} size={[1.76, 1.76, 0.12]} className="iso-plinth" />
      {children}
    </g>
  );
}
const PLINTH = 0.34;

/** Route 53: a globe on its stand. */
export function Globe({ at: [x, y] }: ObjectProps) {
  const base = PLINTH + 0.3;
  const radius = 0.78;
  const [cx, bottom] = project([x + 1, y + 1, base]);
  const r = radius * UNIT;
  return (
    <g>
      <Cylinder at={[x + 1, y + 1, PLINTH]} radius={0.42} topRadius={0.22} height={0.36} />
      <Ball at={[x + 1, y + 1, base]} radius={radius} />
      <g className="iso-line" transform={`translate(${cx} ${bottom - r}) rotate(-18)`}>
        <ellipse rx={r * 0.42} ry={r} />
        <ellipse rx={r * 0.82} ry={r} />
        <path d={`M0 ${-r}V${r}M${-r} 0Q0 ${r * 0.36} ${r} 0M${-r * 0.86} ${-r * 0.5}Q0 ${-r * 0.2} ${r * 0.86} ${-r * 0.5}M${-r * 0.86} ${r * 0.5}Q0 ${r * 0.84} ${r * 0.86} ${r * 0.5}`} />
      </g>
    </g>
  );
}

/** IAM: a shield with a keyhole. */
export function Shield({ at: [x, y] }: ObjectProps) {
  return (
    <Slab at={[x + 1, y + 0.75, PLINTH]} depth={0.4} d="M0 -1.65Q.35 -1.4 .72 -1.38V-.8Q.68 -.25 0 0Q-.68 -.25 -.72 -.8V-1.38Q-.35 -1.4 0 -1.65Z">
      <path className="iso-line" d="M0 -1.46Q.3 -1.26 .57 -1.24V-.8Q.53 -.35 0 -.15Q-.53 -.35 -.57 -.8V-1.24Q-.3 -1.26 0 -1.46Z" />
      <path className="iso-ink" d="M0 -1.1a.17 .17 0 0 1 .08 .32L.14 -.45H-.14L-.08 -.78A.17 .17 0 0 1 0 -1.1Z" />
    </Slab>
  );
}

function ShippingContainer({ at: [x, y, z = 0], logo }: ObjectProps & { logo?: string }) {
  const [w, d, h] = [1.6, 0.72, 0.62];
  return (
    <g>
      <Box at={[x, y, z]} size={[w, d, h]} />
      <Art on="left" at={[x, y + d, z + h]}>
        <path className="iso-slot" d={Array.from({ length: 9 }, (_, index) => `M${0.16 + index * 0.16} .08V.54`).join('')} />
        {logo && <Logo name={logo} x={0.56} y={0.07} size={0.48} />}
      </Art>
      <Art on="right" at={[x + w, y + d, z + h]}>
        <path className="iso-line" d="M.36 .05V.57M.22 .1V.52M.5 .1V.52M.22 .32h.08M.42 .32h.08" />
      </Art>
    </g>
  );
}

/** ECR: images are shipping containers in a stack. */
export function ContainerStack({ at: [x, y] }: ObjectProps) {
  return (
    <g>
      <ShippingContainer at={[x + 0.2, y + 0.2, PLINTH]} />
      <ShippingContainer at={[x + 0.2, y + 1.02, PLINTH]} logo="ecr" />
      <ShippingContainer at={[x + 0.2, y + 0.55, PLINTH + 0.62]} />
    </g>
  );
}

/** S3: a bucket with objects in it. */
export function Bucket({ at: [x, y] }: ObjectProps) {
  const height = 1.15;
  const [cx, rim] = project([x + 1, y + 1, PLINTH + height]);
  const [rx, ry] = [0.8 * 1.2247 * UNIT, 0.8 * 0.7071 * UNIT];
  return (
    <g>
      <Cylinder at={[x + 1, y + 1, PLINTH]} radius={0.52} topRadius={0.8} height={height} />
      <ellipse className="iso-hollow" cx={cx} cy={rim} rx={rx * 0.86} ry={ry * 0.84} />
      <Ball at={[x + 0.75, y + 0.95, PLINTH + height - 0.25]} radius={0.24} className="iso-light-tone" />
      <Prism at={[x + 1.2, y + 0.85, PLINTH + height - 0.2]} radius={0.24} height={0.34} sides={6} className="iso-light-tone" />
      <path className="iso-left" d={`M${cx - rx} ${rim}A${rx} ${ry} 0 0 0 ${cx + rx} ${rim}L${cx + rx * 0.86} ${rim}A${rx * 0.86} ${ry * 0.84} 0 0 1 ${cx - rx * 0.86} ${rim}Z`} />
      <path className="iso-wire" d={`M${cx - rx} ${rim + 1}C${cx - rx * 0.9} ${rim + 26} ${cx + rx * 0.9} ${rim + 26} ${cx + rx} ${rim + 1}`} />
    </g>
  );
}

/** SQS: messages waiting in line. */
export function EnvelopeQueue({ at: [x, y] }: ObjectProps) {
  return (
    <g>
      {[0.25, 0.8, 1.35].map((back) => (
        <Slab key={back} at={[x + 0.25, y + back, PLINTH]} depth={0.18} d="M0 0V-1H1.5V0Z">
          <path className="iso-line" d="M0 -1L.75 -.42L1.5 -1M0 0L.55 -.56M1.5 0L.95 -.56" />
        </Slab>
      ))}
    </g>
  );
}

/** ALB: an appliance that splits the traffic. */
export function LoadBalancer({ at: [x, y, z = 0] }: ObjectProps) {
  return (
    <g>
      <Box at={[x - 0.1, y - 0.1, z]} size={[1.7, 2.4, 0.14]} />
      <Box at={[x, y, z + 0.14]} size={[1.5, 2.2, 0.86]} />
      <Box at={[x - 0.06, y - 0.06, z + 1]} size={[1.62, 2.32, 0.12]} className="iso-light-tone" />
      <Art on="left" at={[x, y + 2.2, z + 1]}>
        {slots(5, 0.18, 0.2, 0.7)}
        {lights(2, 1.1, 0.25, 0.2)}
      </Art>
      <Art on="right" at={[x + 1.5, y + 2.2, z + 1]}>
        <path className="iso-port" d="M.2 .22h.3v.24h-.3zM.66 .22h.3v.24h-.3zM1.12 .22h.3v.24h-.3zM1.58 .22h.3v.24h-.3z" />
        {lights(4, 0.35, 0.64, 0.46)}
      </Art>
      <Art on="top" at={[x + 0.75, y + 1.1, z + 1.12]}>
        <path className="iso-ink-line" d={SPLIT + SPLIT_HEADS} />
      </Art>
    </g>
  );
}

/** The EKS control plane: a seven-sided tower with the Kubernetes wheel on top. */
export function ControlPlane({ at: [x, y, z = 0] }: ObjectProps) {
  const middle: Point = [x + 1, y + 1, z];
  return (
    <g>
      <Prism at={middle} radius={1.18} height={0.16} sides={7} />
      <Prism at={[x + 1, y + 1, z + 0.16]} radius={1} height={0.42} sides={7} />
      <Prism at={[x + 1, y + 1, z + 0.58]} radius={1.06} height={0.1} sides={7} className="iso-glow" />
      <Prism at={[x + 1, y + 1, z + 0.68]} radius={1} height={0.42} sides={7} />
      <Prism at={[x + 1, y + 1, z + 1.1]} radius={1.08} height={0.12} sides={7} className="iso-white-top" />
      <Art on="top" at={[x + 0.37, y + 0.37, z + 1.22]}>
        <Logo name="kubernetes" size={1.26} />
      </Art>
    </g>
  );
}

/** Ingress: the gate every request comes through. */
export function Gate({ at: [x, y, z = 0] }: ObjectProps) {
  const [w, pillar, h] = [0.55, 0.36, 0.95];
  return (
    <g>
      <Box at={[x - 0.1, y - 0.08, z]} size={[w + 0.2, 1.76, 0.1]} />
      <Box at={[x, y, z + 0.1]} size={[w, pillar, h]} />
      <polygon className="iso-beam" points={points([x + w / 2, y + pillar, z + 0.1], [x + w / 2, y + 1.6 - pillar, z + 0.1], [x + w / 2, y + 1.6 - pillar, z + h], [x + w / 2, y + pillar, z + h])} />
      <Box at={[x, y + 1.6 - pillar, z + 0.1]} size={[w, pillar, h]} />
      <Box at={[x - 0.06, y - 0.08, z + 0.1 + h]} size={[w + 0.12, 1.76, 0.3]} className="iso-light-tone" />
      <Art on="right" at={[x + w + 0.06, y + 1.68, z + 0.4 + h]}>
        <path className="iso-ink-line" d="M.5 .15H1.2M1.05 .06L1.2 .15L1.05 .24" />
      </Art>
      <Art on="left" at={[x, y + 1.6, z + 0.1 + h]}>
        {slots(4, 0.13, 0.25, 0.28, 0.16)}
      </Art>
    </g>
  );
}

/** Service: one address in front of many pods. */
export function ServiceHub({ at: [x, y, z = 0] }: ObjectProps) {
  return (
    <g>
      <Cylinder at={[x, y, z]} radius={0.84} height={0.14} />
      <Cylinder at={[x, y, z + 0.14]} radius={0.7} height={0.26} />
      <Art on="top" at={[x, y, z + 0.4]}>
        <path className="iso-ink-line" d={SPLIT} />
      </Art>
      {([[0.42, -0.42], [0.5, 0], [0.42, 0.42]] as const).map(([dx, dy]) => (
        <Ball key={dy} at={[x + dx, y + dy, z + 0.38]} radius={0.12} className="iso-green" />
      ))}
      <Ball at={[x - 0.08, y, z + 0.38]} radius={0.24} />
    </g>
  );
}

/** Secrets: a padlock. */
export function Padlock({ at: [x, y, z = 0] }: ObjectProps) {
  const shackle = 'M.24 -.72V-1.02A.26 .26 0 0 1 .76 -1.02V-.72';
  return (
    <g>
      <Cylinder at={[x + 0.5, y + 0.2, z]} radius={0.72} height={0.12} />
      {[0.12, 0.17, 0.22].map((back, layer) => (
        <Art key={back} on="left" at={[x, y + back, z + 0.12]}>
          <path className={layer === 2 ? 'iso-shackle iso-shackle-front' : 'iso-shackle'} d={shackle} />
        </Art>
      ))}
      <Slab at={[x, y, z + 0.12]} depth={0.42} d="M.1 0H.9Q1 0 1 -.1V-.65Q1 -.75 .9 -.75H.1Q0 -.75 0 -.65V-.1Q0 0 .1 0Z">
        <path className="iso-ink" d="M.5 -.58a.11 .11 0 0 1 .05 .21L.59 -.16H.41L.45 -.37A.11 .11 0 0 1 .5 -.58Z" />
      </Slab>
    </g>
  );
}

/** HPA: more replicas as the load climbs. */
export function Autoscaler({ at: [x, y, z = 0] }: ObjectProps) {
  return (
    <g>
      <Box at={[x, y, z]} size={[1.5, 0.95, 0.12]} />
      {[0.3, 0.62, 0.98].map((height, index) => (
        <Cylinder key={height} at={[x + 0.28 + index * 0.46, y + 0.4, z + 0.12]} radius={0.19} height={height} className={index === 2 ? 'iso-green' : undefined} />
      ))}
      <Art on="left" at={[x, y + 0.8, z + 0.12]}>
        <path className="iso-climb" d="M.08 -.5L.5 -.82L.72 -.78L1.12 -1.3M.86 -1.26L1.12 -1.3L1.16 -1.04" />
      </Art>
    </g>
  );
}

/** A worker node: a rack server, with vents, drive bays and lights. */
export function NodeServer({ at: [x, y, z = 0] }: ObjectProps) {
  return (
    <g>
      <Box at={[x, y, z]} size={[3.6, 2.4, 0.4]} />
      <Art on="left" at={[x, y + 2.4, z + 0.4]}>
        <path className="iso-port" d="M.15 .1h.55v.2h-.55zM.8 .1h.55v.2h-.55zM1.45 .1h.55v.2h-.55z" />
        {slots(3, 2.2, 0.12, 0.65, 0.08)}
        {lights(3, 3.05, 0.2, 0.17)}
      </Art>
      <Art on="right" at={[x + 3.6, y + 2.4, z + 0.4]}>
        {slots(3, 0.2, 0.12, 1.4, 0.08)}
        {lights(2, 1.9, 0.2, 0.2)}
      </Art>
      <Art on="top" at={[x, y, z + 0.4]}>
        <path className="iso-groove" d="M.1 .1H3.5V2.3H.1ZM.1 1.2H3.5" />
      </Art>
    </g>
  );
}

/** A pod: a six-sided capsule with its container inside. */
export function Pod({ at: [x, y, z = 0] }: ObjectProps) {
  return (
    <g className="iso-green">
      <Prism at={[x, y, z]} radius={0.43} height={0.5} sides={6} />
      <Prism at={[x, y, z + 0.5]} radius={0.27} height={0.16} sides={6} />
    </g>
  );
}

/** RDS: a stack of disks. */
export function Database({ at: [x, y, z = 0] }: ObjectProps) {
  const [cx, bottom] = project([x, y, z]);
  const levels = [0, 0.56, 1.12];
  return (
    <g>
      {levels.map((level) => (
        <g key={level}>
          <Cylinder at={[x, y, z + level]} radius={1.02} height={0.12} className="iso-dark-tone" />
          <Cylinder at={[x, y, z + level + 0.12]} radius={1.15} height={0.44} />
          {[-0.62, -0.48, -0.34].map((share) => {
            const edge = Math.sqrt(1 - share * share) * 1.15 * 0.7071;
            return (
              <circle key={share} className="iso-light" cx={cx + share * 1.15 * 1.2247 * UNIT} cy={bottom - (level + 0.33 - edge) * UNIT} r="1.3" />
            );
          })}
        </g>
      ))}
      <Cylinder at={[x, y, z + 1.68]} radius={0.72} height={0.06} className="iso-light-tone" />
    </g>
  );
}

/** A Kafka broker: a server at the head of its topic. */
export function Broker({ at: [x, y, z = 0] }: ObjectProps) {
  const [w, d, h] = [0.88, 1.05, 1.75];
  return (
    <g>
      <Box at={[x, y, z]} size={[w, d, h]} className="iso-server" />
      <Art on="left" at={[x, y + d, z + h]}>
        <path className="iso-port" d="M.1 .16h.68v.24h-.68zM.1 .5h.68v.24h-.68zM.1 .84h.68v.24h-.68z" />
        {[0.28, 0.62, 0.96].map((row) => (
          <g key={row}>{lights(2, 0.55, row, 0.13)}</g>
        ))}
        {slots(3, 0.16, 1.28, 0.56, 0.12)}
      </Art>
      <Art on="right" at={[x + w, y + d, z + h]}>
        {slots(9, 0.2, 0.3, 0.65, 0.13)}
      </Art>
      <Art on="top" at={[x + 0.14, y + 0.22, z + h]}>
        <Logo name="kafka" size={0.6} />
      </Art>
    </g>
  );
}

/** A Kafka topic: a track cut into partitions. */
export function Topic({ at: [x, y, z = 0] }: ObjectProps) {
  const length = 4.4;
  return (
    <g>
      <Box at={[x, y, z]} size={[0.84, length, 0.26]} />
      <Art on="top" at={[x, y, z + 0.26]}>
        <path className="iso-groove" d="M.08 0V4.4M.76 0V4.4M.08 1.1H.76M.08 2.2H.76M.08 3.3H.76" />
      </Art>
      <Box at={[x, y, z + 0.26]} size={[0.08, length, 0.12]} />
      <Box at={[x + 0.76, y, z + 0.26]} size={[0.08, length, 0.12]} />
    </g>
  );
}

/** The messages on a topic, in envelopes. They move, so they are drawn apart from the track. */
export function TopicMessages({ at: [x, , z = 0], messages, delay }: ObjectProps & { messages: readonly number[]; delay: string }) {
  return messages.map((message) => (
    <g key={message} className="iso-message" style={{ animationDelay: delay }}>
      <Box at={[x + 0.14, message, z + 0.28]} size={[0.56, 0.62, 0.16]} className="iso-letter" />
      <Art on="top" at={[x + 0.14, message, z + 0.44]}>
        <path className="iso-ink-line" d="M0 0L.3 .31L0 .62" />
      </Art>
    </g>
  ));
}
