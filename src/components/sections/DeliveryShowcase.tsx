import { useEffect, useRef, useState } from 'react';
import { STEP_IDS, type StepId, type TransformId } from '../../data/delivery';
import { useI18n } from '../../i18n/useI18n';
import { DeliveryGraph, type StepStatus } from './DeliveryGraph';
import { DeliveryTransform, type TransformMode } from './DeliveryTransform';
import './DeliveryShowcase.css';

const DURATION: Record<StepId, number> = {
  push: 1100,
  terraform: 8000,
  test: 4200,
  image: 4200,
  canary: 5600,
  live: 3200,
};

/** What the transform shows during a step: the first file waits during the push, the last result stays when live. */
function transformOf(step: StepId): { id: TransformId; mode: TransformMode } {
  if (step === 'push') return { id: 'terraform', mode: 'before' };
  if (step === 'live') return { id: 'canary', mode: 'after' };
  return { id: step, mode: 'run' };
}

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** A release from git push to EKS: the pipeline runs a step, and the step's file turns into its result. */
export function DeliveryShowcase() {
  const { messages } = useI18n();
  const copy = messages.about.delivery;
  const ref = useRef<HTMLElement>(null);
  const [still] = useState(prefersReducedMotion);
  // `run` counts the steps played, so choosing the current step again restarts it
  const [{ step, run }, setPosition] = useState<{ step: StepId; run: number }>({ step: still ? 'live' : 'push', run: 0 });
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const goTo = (next: StepId) => setPosition((current) => ({ step: next, run: current.run + 1 }));
  const position = STEP_IDS.indexOf(step);
  const status = Object.fromEntries(
    STEP_IDS.map((id, index): [StepId, StepStatus] => [
      id,
      index < position || (index === position && (still || id === 'live'))
        ? 'done'
        : index === position
          ? 'running'
          : 'pending',
    ]),
  ) as Record<StepId, StepStatus>;

  const transform = transformOf(step);
  const running = visible && !paused && !still;

  return (
    <section ref={ref} className="delivery card" aria-labelledby="delivery-title" data-paused={running ? undefined : ''}>
      <header>
        <div>
          <h2 id="delivery-title">{copy.title}</h2>
          <p className="muted">{copy.lead}</p>
        </div>
        {!still && (
          <button type="button" className="delivery-toggle" onClick={() => setPaused(!paused)}>
            {paused ? copy.play : copy.pause}
          </button>
        )}
      </header>
      <DeliveryGraph steps={copy.steps} status={status} current={step} onSelect={goTo} />
      <DeliveryTransform
        key={run}
        id={transform.id}
        result={transform.id === 'terraform' ? undefined : copy.results[transform.id]}
        architecture={copy.architecture}
        mode={still && transform.mode === 'run' ? 'after' : transform.mode}
        running={running}
        duration={DURATION[step]}
        onComplete={() => goTo(STEP_IDS[(position + 1) % STEP_IDS.length])}
      />
    </section>
  );
}
