import type { ArchitectureLabels } from '../../i18n/types';

/*
 * The infrastructure Terraform builds, as an isometric picture that is put together piece by piece:
 * the cloud and its network, the EKS cluster, the servers in it, and the Kafka topics beside it.
 */

const UNIT = 22;
type Point = readonly [x: number, y: number, z?: number];

/** Isometric projection: x runs down to the right, y down to the left, z up. */
const project = ([x, y, z = 0]: Point) => [(x - y) * 0.866 * UNIT, (x + y) * 0.5 * UNIT - z * UNIT] as const;
const points = (...corners: Point[]) => corners.map((corner) => project(corner).map((n) => n.toFixed(1)).join()).join(' ');

interface BoxProps {
  at: Point;
  size: readonly [width: number, depth: number, height: number];
  className?: string;
}

function Box({ at: [x, y, z = 0], size: [w, d, h], className }: BoxProps) {
  const top = z + h;
  return (
    <g className={className}>
      <polygon className="iso-left" points={points([x, y + d, z], [x + w, y + d, z], [x + w, y + d, top], [x, y + d, top])} />
      <polygon className="iso-right" points={points([x + w, y, z], [x + w, y + d, z], [x + w, y + d, top], [x + w, y, top])} />
      <polygon className="iso-top" points={points([x, y, top], [x + w, y, top], [x + w, y + d, top], [x, y + d, top])} />
    </g>
  );
}

const GROUND = 0.4;
const DECK = 0.75;
const SERVERS: readonly Point[] = [[1.2, 1.4], [3.8, 1.4], [1.2, 4.4], [3.8, 4.4]];
const SERVER = { width: 1.7, height: 2.2 };
const TOPICS = [7, 8.2, 9.4];
const CLOUD = 'M-38 14a15 15 0 0 1-2-30a21 21 0 0 1 38-11a17 17 0 0 1 29 11a15 15 0 0 1 9 30Z';
const CLOUD_LAYERS = 9;

function Server({ at: [x, y] }: { at: Point }) {
  const front = y + SERVER.width;
  return (
    <g>
      <Box at={[x, y, DECK]} size={[SERVER.width, SERVER.width, SERVER.height]} />
      {[0.45, 1.1, 1.75].map((z) => (
        <g key={z}>
          <polyline className="iso-etch" points={points([x + 0.25, front, DECK + z], [x + 1.05, front, DECK + z])} />
          <polyline className="iso-led" points={points([x + 1.3, front, DECK + z], [x + 1.42, front, DECK + z])} />
        </g>
      ))}
    </g>
  );
}

interface ArchitectureSceneProps {
  labels: ArchitectureLabels;
  /** How many of the four pieces are in place; the connections appear with the last one */
  shown: number;
}

export function ArchitectureScene({ labels, shown }: ArchitectureSceneProps) {
  const piece = (index: number) => ({ 'data-target': '', 'data-shown': index < shown ? '' : undefined });
  const complete = shown >= 4 ? '' : undefined;

  return (
    <svg className="architecture-scene" viewBox="-185 -62 440 290" data-complete={complete}>
      <g className="iso-piece accent-purple" {...piece(0)}>
        <Box at={[0, 0]} size={[11, 8, GROUND]} className="iso-ground" />
        <g transform="translate(138 6)">
          {Array.from({ length: CLOUD_LAYERS }, (_, layer) => (
            <path key={layer} className={layer === CLOUD_LAYERS - 1 ? 'iso-top' : 'iso-right'} d={CLOUD} transform={`translate(0 ${-layer})`} />
          ))}
        </g>
        <text x="136" y="-42">{labels.cloud}</text>
      </g>

      <g className="iso-links" data-shown={complete}>
        <polyline points={points([6.2, 2.6, GROUND], [7, 2.6, GROUND])} />
        <polyline points={points([6.2, 5.4, GROUND], [7, 5.4, GROUND])} />
        <path d="M138 22V84" />
      </g>

      <g className="iso-piece accent-cyan" {...piece(1)}>
        <Box at={[0.6, 0.8, GROUND]} size={[5.6, 6.4, DECK - GROUND]} />
        <text x="-98" y="182">{labels.cluster}</text>
      </g>

      <g className="iso-piece accent-purple" {...piece(2)}>
        {SERVERS.map((at) => (
          <Server key={at.join()} at={at} />
        ))}
        <text x="-112" y="-4">{labels.servers}</text>
      </g>

      <g className="iso-piece accent-magenta" {...piece(3)}>
        {TOPICS.map((x, topic) => (
          <g key={x}>
            <Box at={[x, 0.8, GROUND]} size={[0.85, 6.4, 0.4]} />
            {[1.2, 3.1, 5].map((y) => (
              <g key={y} className="iso-message" style={{ animationDelay: `${topic * -0.5}s` }}>
                <Box at={[x + 0.17, y, GROUND + 0.4]} size={[0.5, 0.5, 0.4]} />
              </g>
            ))}
          </g>
        ))}
        <text x="168" y="196">{labels.topics}</text>
      </g>
    </svg>
  );
}
