import type { CSSProperties, ReactNode } from 'react';
import type { ArchitectureLabels } from '../../i18n/types';

/*
 * The infrastructure Terraform builds, as an isometric picture put together in four pieces: the AWS network
 * and services, the EKS cluster with its Kubernetes objects, the nodes with their pods, and the data stores.
 */

const UNIT = 22;
type Point = readonly [x: number, y: number, z?: number];

/** Isometric projection: x runs down to the right, y down to the left, z up. */
const project = ([x, y, z = 0]: Point) => [(x - y) * 0.866 * UNIT, (x + y) * 0.5 * UNIT - z * UNIT] as const;
const points = (...corners: Point[]) => corners.map((corner) => project(corner).map((n) => n.toFixed(1)).join()).join(' ');

/** Delays a part within its piece, so the piece arrives part by part. */
const order = (index: number) => ({ '--part': index }) as CSSProperties;

function Part({ index, children }: { index: number; children: ReactNode }) {
  return (
    <g className="iso-part" style={order(index)}>
      {children}
    </g>
  );
}

interface BoxProps {
  at: Point;
  size: readonly [width: number, depth: number, height: number];
  className?: string;
  /** A logo from public/technology-icons, painted on the top */
  logo?: string;
}

function Box({ at: [x, y, z = 0], size: [w, d, h], className, logo }: BoxProps) {
  const top = z + h;
  const side = Math.min(w, d) * 0.72;
  const [logoX, logoY] = project([x + (w - side) / 2, y + (d - side) / 2, top]);
  const [run, rise] = [0.866 * UNIT * side, 0.5 * UNIT * side];
  return (
    <g className={className}>
      <polygon className="iso-left" points={points([x, y + d, z], [x + w, y + d, z], [x + w, y + d, top], [x, y + d, top])} />
      <polygon className="iso-right" points={points([x + w, y, z], [x + w, y + d, z], [x + w, y + d, top], [x + w, y, top])} />
      <polygon className="iso-top" points={points([x, y, top], [x + w, y, top], [x + w, y + d, top], [x, y + d, top])} />
      {logo && (
        <image
          href={`${import.meta.env.BASE_URL}technology-icons/${logo}.svg`}
          width="1"
          height="1"
          transform={`matrix(${run} ${rise} ${-run} ${rise} ${logoX} ${logoY})`}
        />
      )}
    </g>
  );
}

function Cylinder({ at: [x, y, z = 0], radius, height }: { at: Point; radius: number; height: number }) {
  const [cx, bottom] = project([x, y, z]);
  const [rx, ry] = [radius * 1.2247 * UNIT, radius * 0.7071 * UNIT];
  const top = bottom - height * UNIT;
  const ring = (at: number) => `M${cx - rx} ${at}A${rx} ${ry} 0 0 0 ${cx + rx} ${at}`;
  return (
    <g>
      <path className="iso-left" d={`${ring(bottom)}V${top}H${cx - rx}Z`} />
      <ellipse className="iso-top" cx={cx} cy={top} rx={rx} ry={ry} />
      {[1 / 3, 2 / 3].map((share) => (
        <path key={share} className="iso-ring" d={ring(top + (bottom - top) * share)} />
      ))}
    </g>
  );
}

const GROUND = 0.4;
const DECK = 0.75;
const NODES = [1, 3.7, 6.4];
const PODS: readonly Point[] = [0.35, 1.4].flatMap((y) => [0.3, 1.4, 2.5].map((x): Point => [x, y]));
const TOPICS = [11.9, 12.95, 14];
const MESSAGES = [5.45, 6.75, 8.05];
const BROKER = { y: 4.1, width: 0.85, depth: 1.05, height: 1.7 };
// Services of the region, outside the VPC
const SERVICES = [
  { name: 'IAM', logo: 'aws-iam', x: 4.5 },
  { name: 'ECR', logo: 'ecr', x: 7.5 },
  { name: 'S3', logo: 's3', x: 10.5 },
  { name: 'SQS', logo: 'sqs', x: 13.5 },
];

/** A server at the head of its topic, with drive bays and lights on the front. */
function Broker({ x }: { x: number }) {
  const front = BROKER.y + BROKER.depth;
  return (
    <g>
      <Box at={[x, BROKER.y, GROUND]} size={[BROKER.width, BROKER.depth, BROKER.height]} className="iso-server" />
      {[0.7, 1.05, 1.4].map((z) => (
        <g key={z}>
          <polyline className="iso-etch" points={points([x + 0.15, front, GROUND + z], [x + 0.5, front, GROUND + z])} />
          <polyline className="iso-led" points={points([x + 0.68, front, GROUND + z], [x + 0.7, front, GROUND + z])} />
        </g>
      ))}
    </g>
  );
}

const CLOUD = 'M-38 14a15 15 0 0 1-2-30a21 21 0 0 1 38-11a17 17 0 0 1 29 11a15 15 0 0 1 9 30Z';
const CLOUD_LAYERS = 9;

/** Text centred over a point of the picture, moved by dy px. */
function Label({ over, dy = 0, children }: { over: Point; dy?: number; children: string }) {
  const [x, y] = project(over);
  return (
    <text x={x} y={y + dy}>
      {children}
    </text>
  );
}

interface ArchitectureSceneProps {
  labels: ArchitectureLabels;
  /** How many of the four pieces are in place; the traffic starts with the last one */
  shown: number;
}

export function ArchitectureScene({ labels, shown }: ArchitectureSceneProps) {
  const piece = (index: number) => ({ 'data-target': '', 'data-shown': index < shown ? '' : undefined });
  const complete = shown >= 4 ? '' : undefined;
  // Too small to label the picture on a phone: the names are listed under it instead
  const legend = [
    ['VPC', 'Route 53', 'ALB', ...SERVICES.map((service) => service.name)],
    [labels.cluster, labels.controlPlane, 'Ingress', 'Service', 'HPA', 'Secrets'],
    [labels.nodes, 'Pods'],
    [labels.brokers, labels.topics, 'RDS'],
  ];

  return (
    <div className="architecture" data-complete={complete}>
      <svg className="architecture-scene" viewBox="-205 -88 575 396">
        <g className="iso-piece accent-purple" {...piece(0)}>
          <Part index={0}>
            <Box at={[0, 0]} size={[16, 10, GROUND]} className="iso-ground" />
            <Label over={[2, 10]} dy={30}>VPC</Label>
          </Part>
          <Part index={1}>
            <g transform="translate(262 -22)">
              {Array.from({ length: CLOUD_LAYERS }, (_, layer) => (
                <path key={layer} className={layer === CLOUD_LAYERS - 1 ? 'iso-top' : 'iso-right'} d={CLOUD} transform={`translate(0 ${-layer})`} />
              ))}
              <text y="-3">{labels.cloud}</text>
            </g>
          </Part>
          <Part index={2}>
            <Box at={[-3.4, 4]} size={[2, 2, 0.5]} className="iso-tile" logo="route-53" />
            <Label over={[-2.4, 5]} dy={-38}>Route 53</Label>
          </Part>
          <Part index={3}>
            <Box at={[0.6, 3.9, GROUND]} size={[1.4, 2.2, 1.1]} />
            <Label over={[1.3, 5]} dy={-46}>ALB</Label>
          </Part>
          {SERVICES.map(({ name, logo, x }, index) => (
            <Part key={name} index={index + 2}>
              <Box at={[x, -3.2]} size={[2, 2, 0.5]} className="iso-tile" logo={logo} />
              <Label over={[x + 1, -2.2]} dy={-38}>{name}</Label>
            </Part>
          ))}
        </g>

        <g className="iso-piece accent-cyan" {...piece(1)}>
          <Part index={0}>
            <Box at={[2.8, 0.7, GROUND]} size={[8.2, 8.6, DECK - GROUND]} />
            <Label over={[5.2, 10]} dy={32}>{labels.cluster}</Label>
          </Part>
          <Part index={1}>
            <Box at={[3.3, 1.1, DECK]} size={[2, 2, 1.2]} className="iso-tile" logo="kubernetes" />
            <Label over={[4.3, 2.1]} dy={-72}>{labels.controlPlane}</Label>
          </Part>
          <Part index={2}>
            <Box at={[3.2, 4.2, DECK]} size={[1.1, 1.6, 0.9]} />
            <Label over={[3.75, 5]} dy={-52}>Ingress</Label>
          </Part>
          <Part index={3}>
            <Box at={[5.1, 4.2, DECK]} size={[1.1, 1.6, 0.6]} />
            <Label over={[5.65, 5]} dy={-44}>Service</Label>
          </Part>
          <Part index={4}>
            <Box at={[3.2, 7.3, DECK]} size={[1.3, 1.5, 0.6]} />
            <Label over={[3.85, 8.05]} dy={-44}>Secrets</Label>
          </Part>
          <Part index={5}>
            <Box at={[5.1, 7.3, DECK]} size={[1.3, 1.5, 0.6]} />
            <Label over={[5.75, 8.05]} dy={-44}>HPA</Label>
          </Part>
        </g>

        {/* A request: DNS, load balancer, ingress, service, pods (drawn first, so they stand in front), then the topics and the database */}
        <g className="iso-links" data-shown={complete}>
          <polyline points={points([-1.4, 5], [0, 5])} />
          <polyline points={points([2, 5, GROUND], [2.8, 5, GROUND])} />
          <polyline points={points([4.3, 5, DECK], [5.1, 5, DECK])} />
          <polyline points={points([6.2, 5, DECK], [7, 5, DECK])} />
          <polyline points={points([6.6, 5, DECK], [6.6, 2.2, DECK], [7, 2.2, DECK])} />
          <polyline points={points([6.6, 5, DECK], [6.6, 7.6, DECK], [7, 7.6, DECK])} />
        </g>

        <g className="iso-piece accent-purple" {...piece(2)}>
          {NODES.map((y, node) => (
            <Part key={y} index={node}>
              <Box at={[7, y, DECK]} size={[3.6, 2.4, 0.4]} />
              {PODS.map(([podX, podY]) => (
                <Box key={`${podX}-${podY}`} at={[7 + podX, y + podY, DECK + 0.4]} size={[0.7, 0.7, 0.7]} className="iso-pod" />
              ))}
            </Part>
          ))}
          <Part index={3}>
            <Label over={[8.8, 4.9]} dy={-58}>Pods</Label>
            <Label over={[8.8, 10]} dy={32}>{labels.nodes}</Label>
          </Part>
        </g>

        <g className="iso-piece accent-magenta" {...piece(3)}>
          <Part index={0}>
            <Cylinder at={[14.2, 1.7, GROUND]} radius={1.15} height={1.5} />
            <Label over={[14.2, 1.7]} dy={-24}>RDS</Label>
          </Part>
          {TOPICS.map((x, topic) => (
            <Part key={x} index={topic + 1}>
              <Broker x={x} />
              <Box at={[x, 5.2, GROUND]} size={[0.8, 4.4, 0.4]} />
              {MESSAGES.map((y) => (
                <g key={y} className="iso-message" style={{ animationDelay: `${topic * -0.5}s` }}>
                  <Box at={[x + 0.15, y, GROUND + 0.4]} size={[0.5, 0.5, 0.4]} />
                </g>
              ))}
            </Part>
          ))}
          <Part index={4}>
            <polyline className="iso-leader" points={points([14.9, 4.6, 1.2], [17.2, 4.6, 1.2])} />
            <Label over={[18.4, 4.6]} dy={-6}>{labels.brokers}</Label>
            <Label over={[16, 7.4]} dy={42}>{labels.topics}</Label>
          </Part>
        </g>

        <g className="iso-links" data-shown={complete}>
          <polyline points={points([11, 4.7, GROUND], [11.9, 4.7, GROUND])} />
          <polyline points={points([11, 1.7, GROUND], [13, 1.7, GROUND])} />
        </g>
      </svg>
      <ul className="architecture-legend">
        {legend.map((names, index) =>
          names.map((name) => (
            <li key={name} data-shown={index < shown ? '' : undefined}>
              {name}
            </li>
          )),
        )}
      </ul>
    </div>
  );
}
