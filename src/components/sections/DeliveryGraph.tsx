import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { EDGES, STEP_IDS, STEP_LOGOS, WATCHED, type StepId } from '../../data/delivery';
import type { TitledText } from '../../i18n/types';
import { DatadogMark } from '../ui/DatadogMark';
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
/** Side by side the nodes are narrow, and some texts take two lines */
const WIDE_NODE_HEIGHT = 74;
const COLUMNS = 6;
/** Datadog: as wide as the whole graph */
const WATCHER_HEIGHT = 56;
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
      height: row(6) + nodeHeight / 2 + 1,
      at: {
        push: [width / 2, row(0)],
        actions: [width / 2, row(1)],
        test: [left, row(2)],
        terraform: [right, row(2)],
        image: [left, row(3)],
        canary: [width / 2, row(4)],
        live: [width / 2, row(5)],
        datadog: [width / 2, row(6)],
      },
    };
  }
  const nodeWidth = Math.min(190, width / COLUMNS - 14);
  const column = (index: number) => nodeWidth / 2 + 1 + (index * (width - nodeWidth - 2)) / (COLUMNS - 1);
  const upper = WIDE_NODE_HEIGHT / 2 + 9;
  const lower = upper + WIDE_NODE_HEIGHT + 22;
  const middle = (upper + lower) / 2;
  const height = lower + WIDE_NODE_HEIGHT / 2 + 34 + WATCHER_HEIGHT + 1;
  return {
    vertical: false,
    nodeWidth,
    nodeHeight: WIDE_NODE_HEIGHT,
    height,
    at: {
      push: [column(0), middle],
      actions: [column(1), middle],
      test: [column(2), upper],
      image: [column(3), upper],
      terraform: [(column(2) + column(3)) / 2, lower],
      canary: [column(4), middle],
      live: [column(5), middle],
      datadog: [width / 2, height - WATCHER_HEIGHT / 2 - 1],
    },
  };
}

/** Straight down to Datadog. Stacked, only from the live service: the others would cross the steps between. */
function watchPath({ at, vertical, nodeHeight }: Layout, from: StepId) {
  if (vertical && from !== 'live') return undefined;
  const [x, y] = at[from];
  return `M${x} ${y + nodeHeight / 2}V${at.datadog[1] - (vertical ? nodeHeight : WATCHER_HEIGHT) / 2}`;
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

/** The pipeline as a graph, with Datadog under it all: each step is a button that plays the showcase from there. */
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
  const edges = [
    ...EDGES.map(([from, to]) => ({ from, to, d: edgePath(layout, from, to) })),
    ...WATCHED.map((from) => ({ from, to: 'datadog' as const, d: watchPath(layout, from) })),
  ];

  return (
    <div ref={ref} className="delivery-graph" style={{ height: layout.height }}>
      <svg className="delivery-edges" width={width} height={layout.height} aria-hidden="true">
        {edges.map(({ from, to, d }) =>
          d ? (
            <g key={from + to} data-status={status[from] === 'done' ? status[to] : 'pending'}>
              <path className="delivery-edge" d={d} />
              <path className="delivery-edge-flow" d={d} pathLength={1} />
            </g>
          ) : null,
        )}
      </svg>
      <ol>
        {STEP_IDS.map((id) => {
          const [x, y] = layout.at[id];
          const logo = id === 'datadog' ? null : STEP_LOGOS[id];
          const nodeWidth = id === 'datadog' ? width : layout.nodeWidth;
          const nodeHeight = id === 'datadog' && !layout.vertical ? WATCHER_HEIGHT : layout.nodeHeight;
          const style: CSSProperties = {
            width: nodeWidth,
            height: nodeHeight,
            left: x - nodeWidth / 2,
            top: y - nodeHeight / 2,
          };
          return (
            <li key={id} className="delivery-node" data-step={id} data-status={status[id]} style={style}>
              <button type="button" aria-current={current === id ? 'step' : undefined} onClick={() => onSelect(id)}>
                <span className="delivery-node-icon" aria-hidden="true">
                  {id === 'datadog' ? (
                    <DatadogMark />
                  ) : logo ? (
                    <img src={`${import.meta.env.BASE_URL}technology-icons/${logo}.svg`} alt="" />
                  ) : (
                    <Icon name="branch" />
                  )}
                </span>
                <span className="delivery-node-copy">
                  <strong>{steps[id].title}</strong>
                  <small>{steps[id].text}</small>
                </span>
                <span className="delivery-node-state" aria-hidden="true">
                  <Icon name="check" size={12} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
