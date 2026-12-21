import type { CSSProperties, ReactNode } from 'react';
import type { ArchitectureLabels } from '../../i18n/types';
import {
  Autoscaler, Broker, Bucket, ContainerStack, ControlPlane, Database, EnvelopeQueue, Gate, Globe, LoadBalancer,
  NodeServer, Padlock, Plinth, Pod, ServiceHub, Shield, Topic,
} from './ArchitectureObjects';
import { points, project, type Point } from './isometric';
import { Art, Box, IsoDefs } from './IsometricShapes';

/*
 * The infrastructure Terraform builds, as an isometric picture put together in four pieces: the AWS network
 * and services, the EKS cluster with its Kubernetes objects, the nodes with their pods, and the data stores.
 */

/** Delays a part within its piece, so the piece arrives part by part. */
const order = (index: number) => ({ '--part': index }) as CSSProperties;

function Part({ index, children }: { index: number; children: ReactNode }) {
  return (
    <g className="iso-part" style={order(index)}>
      {children}
    </g>
  );
}

const GROUND = 0.4;
const DECK = 0.75;
const NODES = [1, 3.7, 6.4];
const PODS: readonly Point[] = [0.65, 1.75].flatMap((y) => [0.65, 1.8, 2.95].map((x): Point => [x, y]));
const TOPICS = [11.9, 12.95, 14];
const MESSAGES = [5.4, 6.65, 7.9];
// Services of the region, outside the VPC
const SERVICES = [
  { name: 'IAM', color: '#dd344c', Shape: Shield, x: 4.5 },
  { name: 'ECR', color: '#ed7100', Shape: ContainerStack, x: 7.5 },
  { name: 'S3', color: '#7aa116', Shape: Bucket, x: 10.5 },
  { name: 'SQS', color: '#e7157b', Shape: EnvelopeQueue, x: 13.5 },
];

const CLOUD = 'M-38 14a15 15 0 0 1-2-30a21 21 0 0 1 38-11a17 17 0 0 1 29 11a15 15 0 0 1 9 30Z';
const CLOUD_LAYERS = 9;
const GRID = [
  ...Array.from({ length: 15 }, (_, x) => `M${x + 1} 0V10`),
  ...Array.from({ length: 9 }, (_, y) => `M0 ${y + 1}H16`),
].join('');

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
        <IsoDefs />
        <g className="iso-piece accent-purple" {...piece(0)}>
          <Part index={0}>
            <Box at={[0, 0]} size={[16, 10, GROUND]} className="iso-ground" />
            <Art on="top" at={[0, 0, GROUND]}>
              <path className="iso-grid" d={GRID} />
              <path className="iso-subnet" d="M.25 2.9H2.35V7.1H.25ZM2.55 .45H11.25V9.55H2.55ZM11.5 .45H15.75V9.8H11.5Z" />
            </Art>
            <Label over={[2, 10]} dy={30}>VPC</Label>
          </Part>
          <Part index={1}>
            <g transform="translate(262 -22)">
              {Array.from({ length: CLOUD_LAYERS }, (_, layer) => (
                <path key={layer} className={layer === CLOUD_LAYERS - 1 ? 'iso-top' : 'iso-right'} d={CLOUD} transform={`translate(0 ${-layer})`} />
              ))}
              <path className="iso-shine" d="M-39 -15a11 11 0 0 1 8 -8M-10 -31a15 15 0 0 1 14 -6" />
              <text y="-3">{labels.cloud}</text>
            </g>
          </Part>
          <Part index={2}>
            <Plinth at={[-3.4, 4]} color="#8c4fff">
              <Globe at={[-3.4, 4]} />
            </Plinth>
            <Label over={[-2.4, 5]} dy={-53}>Route 53</Label>
          </Part>
          <Part index={3}>
            <LoadBalancer at={[0.55, 3.9, GROUND]} />
            <Label over={[1.3, 5]} dy={-49}>ALB</Label>
          </Part>
          {SERVICES.map(({ name, color, Shape, x }, index) => (
            <Part key={name} index={index + 2}>
              <Plinth at={[x, -3.2]} color={color}>
                <Shape at={[x, -3.2]} />
              </Plinth>
              <Label over={[x + 1, -2.2]} dy={-50}>{name}</Label>
            </Part>
          ))}
        </g>

        <g className="iso-piece accent-cyan" {...piece(1)}>
          <Part index={0}>
            <Box at={[2.8, 0.7, GROUND]} size={[8.2, 8.6, DECK - GROUND]} />
            <Art on="top" at={[2.8, 0.7, DECK]}>
              <path className="iso-groove" d="M.15 .15H8.05V8.45H.15ZM3.95 .15V8.45M.15 2.75H3.95M.15 5.85H3.95" />
            </Art>
            <Label over={[5.2, 10]} dy={32}>{labels.cluster}</Label>
          </Part>
          <Part index={1}>
            <ControlPlane at={[3.6, 1, DECK]} />
            <Label over={[4.6, 2]} dy={-68}>{labels.controlPlane}</Label>
          </Part>
          <Part index={2}>
            <Gate at={[3.4, 4.2, DECK]} />
            <Label over={[3.75, 5]} dy={-59}>Ingress</Label>
          </Part>
          <Part index={3}>
            <ServiceHub at={[5.65, 5, DECK]} />
            <Label over={[5.65, 5]} dy={-47}>Service</Label>
          </Part>
          <Part index={4}>
            <Padlock at={[3.3, 7.8, DECK]} />
            <Label over={[3.8, 8]} dy={-59}>Secrets</Label>
          </Part>
          <Part index={5}>
            <Autoscaler at={[5.05, 7.5, DECK]} />
            <Label over={[5.75, 8]} dy={-48}>HPA</Label>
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
              <NodeServer at={[7, y, DECK]} />
              {PODS.map(([podX, podY]) => (
                <Pod key={`${podX}-${podY}`} at={[7 + podX, y + podY, DECK + 0.4]} />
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
            <Database at={[14.2, 1.7, GROUND]} />
            <Label over={[14.2, 1.7]} dy={-6}>RDS</Label>
          </Part>
          {TOPICS.map((x, topic) => (
            <Part key={x} index={topic + 1}>
              <Broker at={[x, 4.1, GROUND]} />
              <Topic at={[x, 5.2, GROUND]} messages={MESSAGES} delay={`${topic * -0.5}s`} />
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
