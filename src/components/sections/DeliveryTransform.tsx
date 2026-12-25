import { useEffect, useRef, useState } from 'react';
import { CANARY_WEIGHTS, SOURCES, type TransformId } from '../../data/delivery';
import type { ArchitectureLabels, DeliveryResult } from '../../i18n/types';
import { accentAt } from '../../utils/accent';
import { DatadogMark } from '../ui/DatadogMark';
import { Icon } from '../ui/Icon';
import { ArchitecturePicture } from './ArchitecturePicture';
import {
  clamp, drawMist, FORM_AT, planBuild, REVEAL, SCAN_START, scanAt, smooth, type FormationName,
} from './deliveryParticles';
import { TestFlask } from './TestFlask';

/*
 * A file slides into a beam of light and turns into a mist, which forms what the step produced. Everything on screen is a
 * function of one progress value (0 to 1), so pausing, jumping and resizing need no extra state.
 */

const PODS = 10;
/** One file and its result give way to the next, in ms */
const FADE = 260;
const ROWS = REVEAL.length;

export type TransformMode = 'before' | 'waiting' | 'run' | 'after' | 'still';

interface DeliveryTransformProps {
  id: TransformId;
  /** The rows it produces; without them, the file becomes the picture of the architecture */
  result: DeliveryResult | undefined;
  architecture: ArchitectureLabels;
  /** Before the file is scanned ("waiting": it is there already, so it does not fade in), while it is, or with the finished result. "still" is one picture of both */
  mode: TransformMode;
  running: boolean;
  duration: number;
  /** How long the finished result stays before the next step, in ms */
  hold: number;
  /** How the mist forms the result */
  formation: FormationName;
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
  hold,
  formation,
  onComplete,
}: DeliveryTransformProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLDivElement>(null);
  const beamRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const finished = mode === 'after' || mode === 'still';
  const elapsed = useRef(0);
  const completeRef = useRef(onComplete);
  const [shown, setShown] = useState(finished ? ROWS : 0);
  // The result starts to show through the mist
  const [formed, setFormed] = useState(finished);
  const source = SOURCES[id];

  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const [stage, card, beam, output, canvas] = [stageRef, sourceRef, beamRef, resultRef, canvasRef].map(
      (ref) => ref.current,
    ) as [HTMLDivElement, HTMLDivElement, HTMLDivElement, HTMLDivElement, HTMLCanvasElement];
    const context = canvas.getContext('2d');

    // Reading the page is slow, so it happens when the size or the theme changes and not on every frame
    const measure = () => {
      const width = stage.clientWidth;
      // The stage is stacked on narrow screens: the file then moves down instead of right
      const vertical = output.offsetTop > card.offsetTop + card.offsetHeight / 2 && output.offsetLeft < width / 3;
      // Both are read where they rest, not where they are in their movement
      card.style.transform = '';
      const build = context && mode === 'run' ? planBuild(formation, { stage, card, beam, output, vertical }) : undefined;
      return {
        width,
        height: stage.clientHeight,
        vertical,
        build,
        beamAt: vertical ? beam.offsetTop : beam.offsetLeft,
        cardSize: vertical ? card.offsetHeight : card.offsetWidth,
        cardStart: vertical ? card.offsetTop : card.offsetLeft,
        theme: document.documentElement.dataset.theme,
      };
    };
    let layout = measure();

    const paint = () => {
      if (layout.theme !== document.documentElement.dataset.theme) layout = measure();
      const { width, height, vertical, build, beamAt, cardSize, cardStart } = layout;
      const progress = mode === 'run' ? clamp(elapsed.current / duration) : finished ? 1 : 0;

      const scan = scanAt(progress);
      // Its right edge first meets the beam, then the file passes through it, and it is gone for good
      const approach = beamAt - cardStart - cardSize;
      const shift =
        mode === 'still' ? 0 : progress < SCAN_START ? approach * smooth(progress / SCAN_START) : approach + cardSize * scan;
      const cut = Math.max(0, shift - approach);
      card.style.transform = vertical ? `translateY(${shift}px)` : `translateX(${shift}px)`;
      card.style.clipPath = vertical ? `inset(0 0 ${cut}px 0)` : `inset(0 ${cut}px 0 0)`;
      // Steps fade into each other. The first file is on screen since the push, and the last result stays when live
      const entering = mode === 'before' || (mode === 'run' && id !== 'terraform');
      const leaving = mode === 'after' || (mode === 'run' && id !== 'canary');
      const fade = running
        ? Math.min(entering ? clamp(elapsed.current / FADE) : 1, leaving ? clamp((duration + hold - elapsed.current) / FADE) : 1)
        : 1;
      card.style.opacity = String((mode === 'still' ? 0.55 : 1) * fade);
      // Only while it leaves: before that, the styles keep the result hidden until it is formed
      output.style.opacity = leaving && fade < 1 && progress >= FORM_AT ? String(fade) : '';
      beam.style.opacity = String(0.35 + 0.65 * (scan > 0 && scan < 1 ? 1 : 0));
      setFormed(progress >= FORM_AT);
      setShown(REVEAL.filter((at) => progress >= at).length);

      if (!context) return;
      // A mist needs no more than one pixel for each CSS pixel, and four times as many would cost frames
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.clearRect(0, 0, width, height);
      if (build) drawMist(context, build, progress);
    };

    paint();
    const remeasure = () => {
      layout = measure();
      paint();
    };
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(remeasure);
    resize?.observe(stage);
    // The grains take their colours from the picture, once it is there
    output.addEventListener('load', remeasure, true);

    let frame = 0;
    if (running) {
      let last = performance.now();
      const tick = (now: number) => {
        // A tab in the background gets no frames: carry on from where it was, without a jump
        elapsed.current += Math.min(64, Math.max(0, now - last));
        last = now;
        paint();
        if (elapsed.current >= duration + hold) completeRef.current();
        else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      output.removeEventListener('load', remeasure, true);
    };
  }, [id, mode, finished, running, duration, hold, formation]);

  const weight = CANARY_WEIGHTS[shown];

  return (
    <div ref={stageRef} className="delivery-stage" data-step={id} aria-hidden="true">
      <div ref={sourceRef} className="delivery-source">
        <p className="delivery-file">{source.file}</p>
        <pre>{source.code.join('\n')}</pre>
      </div>
      <div ref={beamRef} className="delivery-beam" />
      <canvas ref={canvasRef} />
      <div ref={resultRef} className="delivery-result" data-formed={formed ? '' : undefined}>
        {!result && <ArchitecturePicture labels={architecture} live={shown > 0} />}
        {id === 'test' && <TestFlask passed={shown} total={ROWS} />}
        {id === 'datadog' && (
          <div className="delivery-watcher">
            <DatadogMark />
          </div>
        )}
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
                data-shown={index < shown ? '' : undefined}
              >
                <span className="delivery-row-check">
                  <Icon name="check" size={15} />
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
