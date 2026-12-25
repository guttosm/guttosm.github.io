import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { BentoPipeline, type PipelineStatus } from '../ui/MagicBentoVisuals';
import './BootIntro.css';

/*
 * The intro that plays over the site on the first visit of a session: a terminal builds and tests a Go
 * service, builds and pushes its Docker image, and deploys it with Helm to a Kubernetes cluster. The page
 * is already rendered underneath, so search engines and screen readers get the content straight away.
 * Skipped for visitors who prefer reduced motion; Skip, Esc, Enter or a click ends it early.
 */

type Tone = 'plain' | 'dim' | 'ok' | 'success';
type StageId = 'build' | 'test' | 'image' | 'push' | 'helm' | 'rollout';

type Step = { kind: 'cmd'; text: string; stage: StageId } | { kind: 'out'; text: string; tone?: Tone; delay?: number };

interface Line {
  kind: 'cmd' | 'out';
  text: string;
  tone: Tone;
}

const IMAGE = 'ghcr.io/guttosm/portfolio:1.0.0';

// Short on purpose: the whole intro should be over in under three seconds
const SCRIPT: readonly Step[] = [
  { kind: 'cmd', stage: 'build', text: 'go build -o bin/portfolio ./cmd/portfolio' },
  { kind: 'cmd', stage: 'test', text: 'go test -race ./...' },
  { kind: 'out', tone: 'ok', text: 'ok   portfolio/internal/events     0.287s' },
  { kind: 'cmd', stage: 'image', text: `docker build -t ${IMAGE} .` },
  { kind: 'out', tone: 'dim', text: '[+] Building 18.2s (12/12) FINISHED' },
  { kind: 'cmd', stage: 'push', text: `docker push ${IMAGE}` },
  { kind: 'out', tone: 'dim', text: '1.0.0: digest: sha256:7c41e9a0…b2f0 size: 1158' },
  { kind: 'cmd', stage: 'helm', text: 'helm upgrade --install portfolio ./chart -n web' },
  { kind: 'out', text: 'Release "portfolio" has been upgraded. Happy Helming!' },
  { kind: 'cmd', stage: 'rollout', text: 'kubectl rollout status deploy/portfolio -n web' },
  { kind: 'out', text: 'deployment "portfolio" successfully rolled out', delay: 120 },
  { kind: 'out', tone: 'success', text: '✓ portfolio is live' },
];

// The steps of the pipeline card beside the terminal (the DevOps bento's "git push" visual)
const STAGES: readonly { id: StageId; label: string }[] = [
  { id: 'build', label: 'Go build' },
  { id: 'test', label: 'Go test' },
  { id: 'image', label: 'Docker build' },
  { id: 'push', label: 'Docker push' },
  { id: 'helm', label: 'Helm upgrade' },
  { id: 'rollout', label: 'Rollout' },
];

const STEP_LABELS = STAGES.map((item) => item.label);

// The pipeline card reads its colours from the bento tokens; the intro has no bento grid to set them
const PIPELINE_ACCENT = { '--mb-accent-rgb': '167, 139, 250', '--mb-accent-ink': '#ffffff' } as CSSProperties;

const SEEN_KEY = 'intro-seen';
const TYPE_MS = 16;
const TYPE_CHARS = 5; // characters typed per tick
const AFTER_COMMAND_MS = 60;
const OUTPUT_MS = 40;
const HOLD_MS = 350;
const LEAVE_MS = 350; // keep in step with boot-out in BootIntro.css

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function shouldPlay() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem(SEEN_KEY) === null;
  } catch {
    // Storage can be blocked (private mode); play it, it can always be skipped
    return true;
  }
}

function remember() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Without storage the intro plays again on the next load, which is fine
  }
}

export function BootIntro() {
  const { messages } = useI18n();
  const [phase, setPhase] = useState<'playing' | 'leaving' | 'done'>(() => (shouldPlay() ? 'playing' : 'done'));
  const [lines, setLines] = useState<Line[]>([]);
  const [typing, setTyping] = useState<string | null>(null);
  const [stage, setStage] = useState<StageId | null>(null);
  const [finished, setFinished] = useState(false);

  // Holds the page's own entrances (styles/reveal.css) until the intro starts to leave
  useLayoutEffect(() => {
    if (phase !== 'playing') return undefined;
    document.documentElement.dataset.booting = '';
    return () => {
      delete document.documentElement.dataset.booting;
    };
  }, [phase]);

  // Play the script once
  useEffect(() => {
    if (phase === 'done') return undefined;
    let cancelled = false;
    const run = async () => {
      for (const step of SCRIPT) {
        if (cancelled) return;
        if (step.kind === 'cmd') {
          setStage(step.stage);
          for (let length = TYPE_CHARS; length < step.text.length + TYPE_CHARS; length += TYPE_CHARS) {
            if (cancelled) return;
            setTyping(step.text.slice(0, length));
            await wait(TYPE_MS);
          }
          await wait(AFTER_COMMAND_MS);
          if (cancelled) return;
          setTyping(null);
          setLines((current) => [...current, { kind: 'cmd', text: step.text, tone: 'plain' }]);
        } else {
          await wait(step.delay ?? OUTPUT_MS);
          if (cancelled) return;
          setLines((current) => [...current, { kind: 'out', text: step.text, tone: step.tone ?? 'plain' }]);
        }
      }
      setFinished(true);
      await wait(HOLD_MS);
      // Someone who skipped it is long past it
      if (!cancelled) setPhase((current) => (current === 'playing' ? 'leaving' : current));
    };
    void run();
    return () => {
      cancelled = true;
    };
    // Runs once: later phase changes only end the intro
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fade out, then get out of the way for good
  useEffect(() => {
    if (phase !== 'leaving') return undefined;
    remember();
    const timer = window.setTimeout(() => setPhase('done'), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  // While it plays: no scrolling underneath, and Esc or Enter skips
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') setPhase('leaving');
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [phase]);

  if (phase === 'done') return null;

  const reached = STAGES.findIndex((item) => item.id === stage);
  // Steps before the current command are done, the current one runs, the rest wait
  const status: PipelineStatus[] = STAGES.map((_, index) =>
    finished || index < reached ? 'done' : index === reached ? 'running' : 'pending',
  );

  return (
    <div className="boot-intro" data-leaving={phase === 'leaving' ? '' : undefined} onClick={() => setPhase('leaving')}>
      <div className="boot-stage-area">
        <div className="boot-terminal" aria-hidden="true">
          <div className="boot-titlebar">
            <span className="boot-dot boot-dot-red" />
            <span className="boot-dot boot-dot-yellow" />
            <span className="boot-dot boot-dot-green" />
            <span className="boot-title">gsm@portfolio: ~/portfolio</span>
          </div>
          <div className="boot-screen">
            {lines.map((line, index) => (
              <p key={index} className={`boot-line boot-${line.kind} boot-tone-${line.tone}`}>
                {line.kind === 'cmd' && <span className="boot-prompt">$ </span>}
                {line.tone === 'ok' ? (
                  <>
                    <span className="boot-ok">ok</span>
                    {line.text.slice(2)}
                  </>
                ) : (
                  line.text
                )}
              </p>
            ))}
            {!finished && (
              <p className="boot-line boot-cmd">
                <span className="boot-prompt">$ </span>
                {typing}
                <span className="boot-cursor" />
              </p>
            )}
          </div>
        </div>

        <div className="magic-bento boot-pipeline" style={PIPELINE_ACCENT}>
          <BentoPipeline trigger="git push" meta="main · deploy to k8s" steps={STEP_LABELS} status={status} />
        </div>
      </div>

      <button
        type="button"
        className="boot-skip"
        onClick={(event) => {
          event.stopPropagation();
          setPhase('leaving');
        }}
      >
        {messages.intro.skip} <kbd>Esc</kbd>
      </button>
    </div>
  );
}
