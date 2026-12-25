import { useEffect, useId, useRef, type ReactNode } from 'react';
import {
  CABLES, FRAME, LETTERS, NAMES, WATCH_CORNER, WATCH_KNOTS, WATCH_LINES, WATCH_TWIGS, WATCHED,
  type ArchitectureName, type Cable, type PartId, type Point,
} from '../../data/architecture';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import type { ArchitectureLabels } from '../../i18n/types';
import { arrowBody, arrowHead, between, groundArea, onGround, roundedArea, roundedLine } from '../../utils/cablePath';
import { cx } from '../../utils/cx';
import { showLoaded } from '../../utils/showLoaded';
import { createCharge, isPart } from './architectureCharge';
import { createRunners } from './architectureRunners';
import './ArchitecturePicture.css';

const FILE = import.meta.env.BASE_URL + 'architecture';
const WIDTHS = [1200, 2000, 4000];

// The load balancer and the database live in the VPC too, so its border goes round them
const FLOOR = groundArea([735, 1345], [-605, 272]);
const [LEFT, TOP, RIGHT, BOTTOM] = FLOOR;
const VPC = roundedArea(
  [
    LEFT, onGround(735, -215), onGround(530, -215), onGround(530, -85), onGround(735, -85), TOP,
    onGround(1275, 272), onGround(1275, 430), onGround(1440, 430), onGround(1440, 100), onGround(1345, 100), BOTTOM,
  ],
  34,
);
const GRID = Array.from({ length: 13 }, (_, index) => (index + 1) / 14)
  .map((share) => {
    const across = [between(LEFT, TOP, share), between(BOTTOM, RIGHT, share)];
    const along = [between(LEFT, BOTTOM, share), between(TOP, RIGHT, share)];
    return `M${across.join('L')}M${along.join('L')}`;
  })
  .join('');
const KAFKA = roundedArea(groundArea([1368, 1558], [-436, -24]), 26);

const ARROWS = CABLES.filter(({ inside }) => !inside);
const ARROWS_ABOVE = ARROWS.filter(({ above }) => above);
// A dot where arrows split up, and in the ingress, where two of them leave
const SPLITS = ARROWS.filter(({ to }) => !isPart(to)).map(({ to, points }) => ({ id: to, at: points[points.length - 1] }));
const isAbove = ({ id }: { id: string }) => ARROWS_ABOVE.some(({ from }) => from === id);
const GATE = { id: 'ingress', at: CABLES.find(({ from }) => from === 'ingress')!.points[0] };

function Arrows({ arrows, dots }: { arrows: readonly Cable[]; dots: readonly { id: string; at: Point }[] }) {
  const lines = arrows.map(({ to, points }) => roundedLine(isPart(to) ? arrowBody(points) : points));
  return (
    <>
      {['casing', 'cable'].map((name) => lines.map((line) => <path key={name + line} className={`architecture-${name}`} d={line} />))}
      {arrows.filter(({ to }) => isPart(to)).map(({ points }) => (
        <path key={String(points)} className="architecture-head" d={arrowHead(points)} />
      ))}
      {dots.map(({ id, at: [x, y] }) => <circle key={id} className="architecture-split" cx={x} cy={y} r="7" />)}
    </>
  );
}

/** Datadog's line round the map, with small circuits growing from it. */
function Watch() {
  const line = WATCH_LINES.join('') + WATCH_CORNER;
  return (
    <g className="architecture-watch">
      {WATCH_TWIGS.map(({ line: twig, end: [x, y], hides }) => (
        <g key={twig} className={cx('architecture-twig', hides && 'architecture-twig-hides')}>
          <path d={twig} />
          <circle cx={x} cy={y} r="4.5" />
        </g>
      ))}
      {['glow', 'line', 'shine'].map((name) => <path key={name} className={`architecture-watch-${name}`} d={line} />)}
      {WATCH_KNOTS.map(([x, y]) => (
        <g key={`${x} ${y}`} className="architecture-knot">
          <circle cx={x} cy={y} r="8" />
          <circle cx={x} cy={y} r="4" />
        </g>
      ))}
    </g>
  );
}

/** A name grows away from its line, so larger or longer text never runs into it. */
function Name({ name: { at: [x, y], leader, onCluster, tight }, text }: { name: ArchitectureName; text: string }) {
  const className = cx(onCluster && 'architecture-on-cluster', tight && 'architecture-tight');
  const start = leader?.[0][0] ?? x;
  const side = Math.abs(start - x) < 5 ? 0 : Math.sign(start - x);
  return (
    <>
      {leader && <path className={cx('architecture-leader', className)} d={roundedLine(leader)} />}
      <text className={className} x={side ? start - side * 9 : x} y={y} textAnchor={side ? (side > 0 ? 'end' : 'start') : 'middle'}>
        {text}
      </text>
    </>
  );
}

/** The objects in the S3 bucket. */
const OBJECTS = [
  { y: 352, name: 33, size: 21 },
  { y: 370, name: 33, size: 27 },
  { y: 388, name: 26, size: 11 },
];

/** Where on their round they stand when nothing may move, in seconds: beside Kafka, where their faces can be seen. */
const STANDING = 12;

/** The parts behind each line of the list under the picture, which ends with Datadog. */
const LISTED: readonly (readonly PartId[])[] = [...NAMES.map(({ parts }) => parts), ['datadog']];

const Drawing = ({ children }: { children: ReactNode }) => <svg viewBox={`0 0 ${FRAME.width} ${FRAME.height}`}>{children}</svg>;

const Layer = ({ name }: { name: 'ground' | 'parts' }) => (
  <img
    src={`${FILE}-${name}-2000.webp`}
    srcSet={WIDTHS.map((width) => `${FILE}-${name}-${width}.webp ${width}w`).join(', ')}
    sizes="(min-width: 1100px) 960px, 84vw"
    alt=""
    loading="lazy"
    decoding="async"
    onLoad={showLoaded}
  />
);

interface ArchitecturePictureProps {
  labels: ArchitectureLabels;
  /** Electricity runs through it, and the gopher and the puppy too, while it is in view */
  live?: boolean;
}

/**
 * The infrastructure Terraform builds, watched by Datadog: the result of the Terraform step on the About page, and the
 * event-driven architecture on the home page. Screen readers get the names of its parts. Where it is narrow, the names
 * move from the picture to a list under it, and light up there with their parts.
 */
export function ArchitecturePicture({ labels, live = true }: ArchitecturePictureProps) {
  const room = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnersRef = useRef<HTMLCanvasElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const names = NAMES.map((name) =>
    // The key stays the same in every language, so the list keeps its elements
    typeof name.text === 'string' ? { name, key: name.text, text: name.text } : { name, ...name.text, text: labels[name.text.key] },
  );

  useEffect(() => {
    const [canvas, ground, list] = [canvasRef.current, runnersRef.current, listRef.current];
    if (!live || !canvas || !ground || !list || typeof IntersectionObserver === 'undefined') return undefined;
    // Out of the way of the page's first seconds: the sheets are only fetched once the map is near
    let runners: ReturnType<typeof createRunners>;
    const charge = still ? undefined : createCharge(canvas);
    const items = Array.from(list.children, (item, index) => ({ item, parts: LISTED[index] }));
    let elapsed = 0;
    let last = 0;
    let frame = 0;
    let inView = false;
    const tick = (now: number) => {
      // A pause or a slow frame does not make it jump
      elapsed += Math.min(64, Math.max(0, now - last)) / 1000;
      last = now;
      runners?.paint(elapsed);
      const lit = charge?.paint(elapsed % charge.duration);
      items.forEach(({ item, parts }) => item.toggleAttribute('data-lit', parts.some((part) => lit?.has(part))));
      frame = requestAnimationFrame(tick);
    };
    const stand = () => still && runners?.paint(STANDING, true);
    const sync = () => {
      cancelAnimationFrame(frame);
      last = performance.now();
      if (inView && !document.hidden && charge) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) runners ??= createRunners(ground, FILE, stand);
      sync();
    });
    observer.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('resize', stand);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('resize', stand);
      runners?.dispose();
      charge?.clear();
      items.forEach(({ item }) => item.removeAttribute('data-lit'));
    };
  }, [live, still]);

  return (
    <div
      className="architecture"
      data-live={live ? '' : undefined}
      role="img"
      aria-label={['AWS', ...names.map(({ text }) => text), 'Datadog'].join(', ')}
    >
      <div className="architecture-picture" style={{ aspectRatio: `${FRAME.width} / ${FRAME.height}` }}>
        <Drawing>
          <radialGradient id={room} cx="50%" cy="46%" r="62%">
            <stop offset="0" />
            <stop offset="0.62" />
            <stop offset="1" />
          </radialGradient>
          <path fill={`url(#${room})`} d={WATCHED} />
          <Watch />
          <path className="architecture-vpc" d={VPC} />
          <path className="architecture-grid" d={GRID} />
          <path className="architecture-kafka" d={KAFKA} />
        </Drawing>
        <Layer name="ground" />
        <Drawing>
          <Arrows arrows={ARROWS.filter(({ above }) => !above)} dots={[GATE, ...SPLITS.filter((split) => !isAbove(split))]} />
        </Drawing>
        <Layer name="parts" />
        <img
          className="architecture-letters"
          src={`${FILE}-letters.webp`}
          alt=""
          loading="lazy"
          style={{
            left: `${(LETTERS.left / FRAME.width) * 100}%`,
            top: `${(LETTERS.top / FRAME.height) * 100}%`,
            width: `${(LETTERS.width / FRAME.width) * 100}%`,
            height: `${(LETTERS.height / FRAME.height) * 100}%`,
          }}
          onLoad={showLoaded}
        />
        <canvas ref={runnersRef} className="architecture-runners" />
        <Drawing>
          <Arrows arrows={ARROWS_ABOVE} dots={SPLITS.filter(isAbove)} />
          <g className="architecture-objects">
            {OBJECTS.map(({ y, name, size }) => (
              <g key={y}>
                <circle cx="1613" cy={y} r="5.5" />
                <rect x="1624" y={y - 5} width={name} height="3.2" rx="1.6" />
                <rect x="1624" y={y + 2.6} width={size} height="2.8" rx="1.4" />
              </g>
            ))}
          </g>
          <g className="architecture-names">
            {names.map(({ name, key, text }) => <Name key={key} name={name} text={text} />)}
          </g>
          <text className="architecture-brand" x="1731" y="150">Datadog</text>
          <text className="architecture-role" x="1732" y="188">{labels.observability}</text>
        </Drawing>
        <canvas ref={canvasRef} />
      </div>
      <ul ref={listRef} className="architecture-legend">
        {names.map(({ key, text }) => <li key={key}>{text}</li>)}
        <li>Datadog</li>
      </ul>
    </div>
  );
}
