import { useEffect, useRef, useState } from 'react';
import { CANARY_WEIGHTS, SOURCES, type TransformId } from '../../data/delivery';
import type { ArchitectureLabels, DeliveryResult } from '../../i18n/types';
import { accentAt } from '../../utils/accent';
import { Icon } from '../ui/Icon';
import { ArchitectureScene } from './ArchitectureScene';
import { TestFlask } from './TestFlask';

/*
 * A file slides into a beam of light and comes out as what the step produced. Everything on screen is a
 * function of one progress value (0 to 1), so pausing, jumping and resizing need no extra state.
 */

const ROWS = 4;
const SCAN_START = 0.1;
const SCAN_END = 0.72;
const FLIGHT = 0.17;
const PARTICLES_PER_ROW = 140;
const PODS = 10;

/** Progress at which the particles of each row have arrived and its result shows. */
const REVEAL = Array.from(
  { length: ROWS },
  (_, row) => SCAN_START + ((row + 0.4) / ROWS) * (SCAN_END - SCAN_START) + FLIGHT,
);

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => value * value * (3 - 2 * value);
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

const PARTICLES = Array.from({ length: ROWS * PARTICLES_PER_ROW }, (_, index) => {
  const row = index % ROWS;
  return {
    row,
    birth: SCAN_START + ((row + Math.random()) / ROWS) * (SCAN_END - SCAN_START),
    from: Math.random(),
    jitter: Math.random() - 0.5,
    phase: Math.random() * Math.PI * 2,
    size: 0.7 + Math.random() * 1.3,
  };
});

export type TransformMode = 'before' | 'run' | 'after';

interface DeliveryTransformProps {
  id: TransformId;
  /** The rows it produces; without them, the file becomes the picture of the architecture */
  result: DeliveryResult | undefined;
  architecture: ArchitectureLabels;
  /** Before the file is scanned, while it is, or with the finished result */
  mode: TransformMode;
  running: boolean;
  duration: number;
  onComplete: () => void;
}

/** Remount it (with a key) to start a step from the beginning. */
export function DeliveryTransform({
  id,
  result,
  architecture,
  mode,
  running,
  duration,
  onComplete,
}: DeliveryTransformProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLDivElement>(null);
  const beamRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const completeRef = useRef(onComplete);
  const [shown, setShown] = useState(mode === 'after' ? ROWS : 0);
  const source = SOURCES[id];

  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const [stage, card, beam, output, canvas] = [stageRef, sourceRef, beamRef, resultRef, canvasRef].map(
      (ref) => ref.current,
    ) as [HTMLDivElement, HTMLDivElement, HTMLDivElement, HTMLDivElement, HTMLCanvasElement];
    const context = canvas.getContext('2d');

    const paint = () => {
      const progress = mode === 'run' ? clamp(elapsed.current / duration) : mode === 'after' ? 1 : 0;
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      // The stage is stacked on narrow screens: the file then moves down instead of right
      const vertical = output.offsetTop > card.offsetTop + card.offsetHeight / 2 && output.offsetLeft < width / 3;
      const cardSize = vertical ? card.offsetHeight : card.offsetWidth;
      const cardStart = vertical ? card.offsetTop : card.offsetLeft;
      const beamAt = vertical ? beam.offsetTop : beam.offsetLeft;

      const scan = clamp((progress - SCAN_START) / (SCAN_END - SCAN_START));
      // Its right edge first meets the beam, then the file passes through it. Afterwards it is back, dimmed
      const returned = clamp((progress - 0.84) / 0.12);
      const approach = beamAt - cardStart - cardSize;
      const shift =
        returned > 0 ? 0 : progress < SCAN_START ? approach * smooth(progress / SCAN_START) : approach + cardSize * scan;
      const cut = returned > 0 ? 0 : Math.max(0, shift - approach);
      card.style.transform = vertical ? `translateY(${shift}px)` : `translateX(${shift}px)`;
      card.style.clipPath = vertical ? `inset(0 0 ${cut}px 0)` : `inset(0 ${cut}px 0 0)`;
      card.style.opacity = String(returned > 0 ? returned * 0.55 : 1);
      beam.style.opacity = String(0.35 + 0.65 * (scan > 0 && scan < 1 ? 1 : 0));
      setShown(REVEAL.filter((at) => progress >= at).length);

      if (!context) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      if (scan <= 0 || progress > SCAN_END + FLIGHT) return;

      const theme = getComputedStyle(stage);
      const colors = (id === 'test' ? ['--ok'] : ['--purple', '--cyan', '--magenta']).map((name) => theme.getPropertyValue(name));
      const origin = stage.getBoundingClientRect();
      // Rows are met at the edge of their card, the pieces of the picture where they stand
      const targets = Array.from(output.querySelectorAll('[data-target]'), (element, index) => {
        const box = element.getBoundingClientRect();
        const x = box.left - origin.left + box.width / 2;
        const y = box.top - origin.top + box.height / 2;
        if (element instanceof SVGElement) return vertical ? { along: y, across: x } : { along: x, across: y };
        return vertical
          ? { along: output.offsetTop + 4, across: output.offsetLeft + output.offsetWidth * ((index + 0.5) / ROWS) }
          : { along: output.offsetLeft + 4, across: y };
      });
      const crossStart = vertical ? card.offsetLeft : card.offsetTop;
      const crossSize = vertical ? card.offsetWidth : card.offsetHeight;

      for (const particle of PARTICLES) {
        const age = (progress - particle.birth) / FLIGHT;
        if (age <= 0 || age >= 1) continue;
        const target = targets[particle.row];
        const along = mix(beamAt, target.along, age);
        const across =
          mix(crossStart + crossSize * particle.from, target.across + particle.jitter * 14, smooth(age)) +
          Math.sin(age * 7 + particle.phase) * 7 * (1 - age);
        context.globalAlpha = Math.min(1, age * 8) * Math.min(1, (1 - age) * 4) * 0.9;
        context.fillStyle = colors[particle.row % colors.length];
        context.beginPath();
        context.arc(vertical ? across : along, vertical ? along : across, particle.size, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };

    paint();
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(paint);
    resize?.observe(stage);

    let frame = 0;
    if (running) {
      let last = performance.now();
      const tick = (now: number) => {
        // A tab in the background gets no frames: carry on from where it was, without a jump
        elapsed.current += Math.min(64, Math.max(0, now - last));
        last = now;
        paint();
        if (elapsed.current >= duration) completeRef.current();
        else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
    };
  }, [id, mode, running, duration]);

  const weight = CANARY_WEIGHTS[shown];

  return (
    <div ref={stageRef} className="delivery-stage" data-step={id} aria-hidden="true">
      <div ref={sourceRef} className="delivery-source">
        <p className="delivery-file">{source.file}</p>
        <pre>{source.code.join('\n')}</pre>
      </div>
      <div ref={beamRef} className="delivery-beam" />
      <canvas ref={canvasRef} />
      <div ref={resultRef} className="delivery-result">
        {!result && <ArchitectureScene labels={architecture} shown={shown} />}
        {id === 'test' && <TestFlask passed={shown} total={ROWS} />}
        {result && (
          <div className="delivery-rows">
            <p className="delivery-result-title">
              {result.title}
              {id === 'canary' && <span>{weight}%</span>}
              {id === 'test' && (
                <span>
                  {shown}/{ROWS}
                </span>
              )}
            </p>
            {id === 'canary' && (
              <div className="delivery-pods">
                {Array.from({ length: PODS }, (_, pod) => (
                  <span key={pod} data-new={pod < (weight / 100) * PODS ? '' : undefined} />
                ))}
              </div>
            )}
            {result.rows.map((row, index) => (
              <div
                key={row.title}
                className={`delivery-row accent-${accentAt(index)}`}
                data-target={id === 'test' ? undefined : ''}
                data-shown={index < shown ? '' : undefined}
              >
                <span className="delivery-row-check">
                  <Icon name="check" size={12} />
                </span>
                <span>
                  <strong>{row.title}</strong>
                  <small>{row.text}</small>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
