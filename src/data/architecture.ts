import type { ArchitectureLabels } from '../i18n/types';

/*
 * The infrastructure Terraform builds, shown on the home page and in the pipeline on the About page,
 * modelled in 3D like the hero's server. scenes/architectureScene.ts renders it into
 * public/architecture-*.webp; ArchitecturePicture puts the names and the moving events over it. Both read this layout.
 *
 * x runs down to the right, z down to the left and y up, seen from the same angle as the server.
 */

export type Vector = readonly [x: number, y: number, z: number];

/** Tops of the two platforms: the VPC, and the EKS cluster on it. */
export const VPC = 0.5;
export const DECK = 0.9;

/** The middle of each object, on what it stands on. */
export const SPOTS = {
  route53: [-2.75, 0.3, 5],
  alb: [1.35, VPC, 5],
  controlPlane: [4.65, DECK, 2.15],
  ingress: [3.8, DECK, 5],
  service: [6, DECK, 5],
  secrets: [4.2, DECK, 8],
  hpa: [6, DECK, 8],
  rds: [14.05, VPC, 1.95],
  iam: [4.85, 0.3, -2.45],
  ecr: [7.85, 0.3, -2.45],
  s3: [10.85, 0.3, -2.45],
  sqs: [13.85, 0.3, -2.45],
  cloud: [10.2, 5.3, -2.8],
} as const satisfies Record<string, Vector>;

/** The corner at the back of each Kafka broker. */
export const BROKERS: readonly Vector[] = [11.75, 13.05, 14.35].map((x): Vector => [x, VPC, 4.3]);
export const BROKER_SIZE: Vector = [1.05, 1.75, 1.05];

/** The EKS nodes, each a rack server with six pods on it. */
export const NODES: readonly Vector[] = [0.95, 3.95, 6.95].map((z): Vector => [7.4, DECK, z]);
export const NODE_SIZE: Vector = [3.3, 0.75, 2.1];
export const PODS: readonly (readonly [x: number, z: number])[] = [0.55, 1.55].flatMap((z) =>
  [0.6, 1.65, 2.7].map((x) => [x, z] as const),
);

/** The Kafka topics: lanes in front of the brokers. */
export const TOPICS: readonly Vector[] = [11.75, 13.05, 14.35].map((x): Vector => [x, VPC, 5.6]);
export const TOPIC_SIZE: Vector = [1.05, 0.22, 3.9];

/**
 * A request and the event it causes: DNS, load balancer, ingress, service and pods, then the broker and
 * the database. `at` is when the event sets off, as a share of the loop.
 */
export const CABLES: readonly { points: readonly Vector[]; at: number }[] = [
  { points: [[-1.9, 0.75, 5], [0.6, 0.75, 5]], at: 0 },
  { points: [[2.1, 1.1, 5], [3.5, 1.1, 5]], at: 0.12 },
  { points: [[3.5, 1.1, 5], [5.3, 1.1, 5]], at: 0.22 },
  { points: [[6.7, 1.1, 5], [7.4, 1.1, 5]], at: 0.3 },
  { points: [[10.7, 1.1, 4.85], [11.75, 1.1, 4.85]], at: 0.44 },
  { points: [[10.7, 1.25, 1.9], [12.8, 1.25, 1.9]], at: 0.74 },
];

/** The event on its topic, between the broker and the consumer that reads it. */
export const TOPIC_EVENTS = TOPICS.map(([x, y, z], index) => ({
  points: [[x + 0.52, y + 0.3, z + 0.1], [x + 0.52, y + 0.3, z + 3.7]] as readonly Vector[],
  at: 0.54 + index * 0.05,
}));

const over = (spot: keyof typeof SPOTS, height: number): Vector => [SPOTS[spot][0], SPOTS[spot][1] + height, SPOTS[spot][2]];

/** The names, each over its object. `below` hangs it under the point instead. */
export const NAMES: readonly { text: string | { key: keyof ArchitectureLabels }; at: Vector; below?: boolean }[] = [
  { text: 'Route 53', at: over('route53', 2.2) },
  { text: 'ALB', at: over('alb', 2) },
  { text: { key: 'controlPlane' }, at: over('controlPlane', 2.05) },
  { text: 'Ingress', at: over('ingress', 1.85) },
  { text: 'Service', at: over('service', 1.05) },
  { text: 'Secrets', at: over('secrets', 1.5) },
  { text: 'HPA', at: over('hpa', 1.5) },
  { text: 'Pods', at: [7.8, 2.5, 1.2] },
  { text: 'RDS', at: over('rds', 2.8) },
  { text: 'IAM', at: over('iam', 2) },
  { text: 'ECR', at: over('ecr', 1.85) },
  { text: 'S3', at: over('s3', 1.95) },
  { text: 'SQS', at: over('sqs', 2.1) },
  { text: { key: 'cloud' }, at: over('cloud', 0.2), below: true },
  { text: 'VPC', at: [1.6, 0, 10.4], below: true },
  { text: { key: 'cluster' }, at: [5, 0, 10.4], below: true },
  { text: { key: 'nodes' }, at: [8.9, 0, 10.4], below: true },
  { text: { key: 'topics' }, at: [13.6, 0, 10.4], below: true },
  { text: { key: 'brokers' }, at: [16.4, 0, 5.2], below: true },
];

/** What the picture shows: its size and centre in the units above, and how far away the camera is. */
export const FRAME = { width: 23, height: 15.4, center: [8.9, 0.7, 4.1] as Vector, distance: 56 };

/** Where a point is in the picture, in percent from its top left corner. */
export function place([x, y, z]: Vector): { left: number; top: number } {
  const [dx, dy, dz] = [x - FRAME.center[0], y - FRAME.center[1], z - FRAME.center[2]];
  const nearer = FRAME.distance / (FRAME.distance - (dx + dy + dz) / Math.sqrt(3));
  return {
    left: 50 + (((dx - dz) / Math.SQRT2) * nearer * 100) / FRAME.width,
    top: 50 - (((2 * dy - dx - dz) / Math.sqrt(6)) * nearer * 100) / FRAME.height,
  };
}
