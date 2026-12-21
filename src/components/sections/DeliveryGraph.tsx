import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { EDGES, STEP_IDS, STEP_LOGOS, type StepId } from '../../data/delivery';
import type { TitledText } from '../../i18n/types';
import { Icon } from '../ui/Icon';

export type StepStatus = 'pending' | 'running' | 'done';

interface Layout {
  vertical: boolean;
  nodeWidth: number;
  nodeHeight: number;
  height: number;
  /** Centre of each node, in px */
  at: Record<StepId, readonly [number, number]>;
}

const NODE_HEIGHT = 62;
const DEFAULT_WIDTH = 1000;
const VERTICAL_BELOW = 860;
/** Below this the labels wrap, so the nodes are taller */
const COMPACT_BELOW = 380;

/** Left to right when there is room, otherwise top to bottom with the parallel steps side by side. */
function layoutFor(width: number): Layout {
  if (width < VERTICAL_BELOW) {
    const nodeWidth = Math.min(230, (width - 12) / 2);
    const left = width / 2 - nodeWidth / 2 - 6;
    const right = width / 2 + nodeWidth / 2 + 6;
    const nodeHeight = width < COMPACT_BELOW ? 80 : NODE_HEIGHT;
    const row = (index: number) => nodeHeight / 2 + 1 + index * (nodeHeight + 30);
    return {
      vertical: true,
      nodeWidth,
      nodeHeight,
      height: row(4) + nodeHeight / 2 + 1,
      at: {
        push: [width / 2, row(0)],
        test: [left, row(1)],
        terraform: [right, row(1)],
        image: [left, row(2)],
        canary: [width / 2, row(3)],
        live: [width / 2, row(4)],
      },
    };
  }
  const nodeWidth = Math.min(184, width / 5 - 28);
  const column = (index: number) => nodeWidth / 2 + 1 + (index * (width - nodeWidth - 2)) / 4;
  const height = 184;
  return {
    vertical: false,
    nodeWidth,
    nodeHeight: NODE_HEIGHT,
    height,
    at: {
      push: [column(0), height / 2],
      test: [column(1), 42],
      image: [column(2), 42],
      terraform: [(column(1) + column(2)) / 2, height - 42],
      canary: [column(3), height / 2],
      live: [column(4), height / 2],
    },
  };
}

function edgePath({ at, vertical, nodeWidth, nodeHeight }: Layout, from: StepId, to: StepId) {
  const [fromX, fromY] = at[from];
  const [toX, toY] = at[to];
  if (vertical) {
    const [y1, y2] = [fromY + nodeHeight / 2, toY - nodeHeight / 2];
    const bend = y2 - 15;
    return `M${fromX} ${y1}L${fromX} ${bend - 14}C${fromX} ${bend + 8} ${toX} ${bend - 8} ${toX} ${y2}`;
  }
  const [x1, x2] = [fromX + nodeWidth / 2, toX - nodeWidth / 2];
  const middle = (x1 + x2) / 2;
  return `M${x1} ${fromY}C${middle} ${fromY} ${middle} ${toY} ${x2} ${toY}`;
}

interface DeliveryGraphProps {
  steps: Record<StepId, TitledText>;
  status: Record<StepId, StepStatus>;
  current: StepId;
  onSelect: (step: StepId) => void;
}

/** The pipeline as a graph: each step is a button that plays the showcase from there. */
export function DeliveryGraph({ steps, status, current, onSelect }: DeliveryGraphProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || DEFAULT_WIDTH));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const layout = layoutFor(width);

  return (
    <div ref={ref} className="delivery-graph" style={{ height: layout.height }}>
      <svg className="delivery-edges" width={width} height={layout.height} aria-hidden="true">
        {EDGES.map(([from, to]) => {
          const d = edgePath(layout, from, to);
          return (
            <g key={from + to} data-status={status[from] === 'done' ? status[to] : 'pending'}>
              <path className="delivery-edge" d={d} />
              <path className="delivery-edge-flow" d={d} pathLength={1} />
            </g>
          );
        })}
      </svg>
      <ol>
        {STEP_IDS.map((id) => {
          const [x, y] = layout.at[id];
          const logo = STEP_LOGOS[id];
          const style: CSSProperties = {
            width: layout.nodeWidth,
            height: layout.nodeHeight,
            left: x - layout.nodeWidth / 2,
            top: y - layout.nodeHeight / 2,
          };
          return (
            <li key={id} className="delivery-node" data-status={status[id]} style={style}>
              <button type="button" aria-current={current === id ? 'step' : undefined} onClick={() => onSelect(id)}>
                <span className="delivery-node-icon" aria-hidden="true">
                  {logo ? (
                    <img src={`${import.meta.env.BASE_URL}technology-icons/${logo}.svg`} alt="" />
                  ) : (
                    <Icon name="branch" size={18} />
                  )}
                </span>
                <span className="delivery-node-copy">
                  <strong>{steps[id].title}</strong>
                  <small>{steps[id].text}</small>
                </span>
                <span className="delivery-node-state" aria-hidden="true">
                  <Icon name="check" size={10} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
