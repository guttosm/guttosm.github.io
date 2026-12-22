import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { Icon } from '../ui/Icon';
import { ArchitectureGlyph } from './ArchitectureGlyph';
import './KafkaDelivery.css';

const PARTITIONS = [0, 1, 2] as const;

const SIGNAL_TYPES = ['traces', 'lag', 'latency'] as const;
const TRACE_SPANS = ['M3 4h32', 'M12 10h39', 'M28 16h30', 'M43 22h23'];
const WAVE = [[0, 15], [8, 15], [13, 11], [19, 13], [25, 12], [31, 4], [36, 20], [42, 12], [48, 15], [54, 8], [60, 15], [72, 15]];
const latencyPath = [0, 72].flatMap((offset) => WAVE.map(([x, y]) => [offset + x, y].join(','))).join(' ');

function TelemetryGraphic({ type }: { type: (typeof SIGNAL_TYPES)[number] }) {
  return (
    <svg className={'signal-chart signal-' + type} viewBox="0 0 72 26" aria-hidden="true">
      {type === 'traces' && TRACE_SPANS.map((d, i) => (
        <g key={d}>
          <path className="signal-guide" d={d} />
          <path className="trace-span" d={d} pathLength="1" style={{ animationDelay: (i * .35 - 1.3) + 's' }} />
        </g>
      ))}
      {type === 'lag' && <>
        <path className="signal-guide" d="M1 23h70" />
        {[15, 10, 18, 12, 16, 8, 11, 5].map((height, i) => (
          <path key={i} className="lag-bar" d={'M' + (6 + i * 8.5) + ' 22v-' + height}
            style={{ animationDelay: (-i * .34) + 's' }} />
        ))}
      </>}
      {type === 'latency' && <>
        <path className="signal-guide" d="M0 22h72" />
        <polyline className="latency-wave" points={latencyPath} />
      </>}
    </svg>
  );
}

function MessageLink({ stage }: { stage: 'publish' | 'consume' | 'write' }) {
  return (
    <div className="kafka-link" data-stage={stage} aria-hidden="true">
      <span>{stage === 'write' ? <code>SQL</code> : <Icon name="envelope" size={18} />}</span>
    </div>
  );
}

export function KafkaDelivery() {
  const { messages } = useI18n();
  const copy = messages.dashboard.delivery;
  const panel = useRef<HTMLElement>(null);
  const [sequence, setSequence] = useState(1);
  const partition = (sequence - 1) % PARTITIONS.length;

  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    let inView = true;
    const sync = () => {
      element.style.setProperty('--flow-play', inView && !document.hidden ? 'running' : 'paused');
    };
    const observer = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    sync();
    observer?.observe(element);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return (
    <article id="event-architecture" ref={panel} className="card home-dashboard__panel kafka-delivery" data-reveal="">
      <h2 id="dashboard-title" className="kafka-heading"><Icon name="branch" /> {messages.dashboard.architecture}</h2>
      <div className="architecture-flow">
        <section id="datadog" className="observe-lane" aria-labelledby="datadog-title">
          <div className="datadog-identity">
            <span className="datadog-mark" aria-hidden="true" />
            <div><span className="flow-label">{copy.telemetry}</span><h3 id="datadog-title">Datadog</h3></div>
          </div>
          <ul className="telemetry-signals">
            {copy.signals.map((label, i) => (
              <li key={label}>
                <span>{label}</span>
                <TelemetryGraphic type={SIGNAL_TYPES[i]} />
              </li>
            ))}
          </ul>
        </section>
        <div id="token-flow" className="auth-lane">
          <span className="flow-label">{copy.auth}</span>
          <div className="auth-path">
            <div className="auth-end"><Icon name="shield" /><span><strong>Okta</strong><small>{copy.issue}</small></span></div>
            <div className="token-path">
              <code onAnimationIteration={() => setSequence((n) => n + 1)}>{'{JWT}'}</code>
            </div>
            <div className="auth-end"><Icon name="key" /><span><strong>Spring Boot API</strong><small>{copy.validate} · <code>stock:write</code></small></span></div>
          </div>
        </div>
        <div id="event-route" className="kafka-route">
          <div className="kafka-node kafka-producer">
            <ArchitectureGlyph kind="api" />
            <span className="kafka-label">{copy.producer}</span>
            <strong>Spring Boot API</strong>
            <code>PATCH /stock</code>
          </div>
          <MessageLink stage="publish" />
          <div className="kafka-node kafka-cluster">
            <div className="kafka-brokers">
              {PARTITIONS.map((id) => {
                const count = Math.floor((sequence + PARTITIONS.length - 1 - id) / PARTITIONS.length);
                return (
                  <div key={id} className="kafka-broker" data-selected={partition === id || undefined}>
                    <ArchitectureGlyph kind="broker" />
                    <small>Broker {id + 1}</small>
                    <span className="kafka-partition">{'P' + id}</span>
                    <span className="partition-log" aria-hidden="true">
                      {[0, 1, 2].map((slot) => (
                        <i key={slot} data-filled={slot < count || undefined} />
                      ))}
                    </span>
                    <span className="sr-only">{copy.partition} {id}{count > 0 && ' · offset ' + (count - 1)}</span>
                  </div>
                );
              })}
            </div>
            <span className="kafka-label kafka-brand"><i aria-hidden="true" />Apache Kafka</span>
            <strong>inventory</strong>
          </div>
          <MessageLink stage="consume" />
          <div className="kafka-node kafka-consumer">
            <ArchitectureGlyph kind="worker" />
            <span className="kafka-label">{copy.consumer}</span>
            <strong>Go</strong>
          </div>
          <MessageLink stage="write" />
          <div className="kafka-node kafka-database">
            <ArchitectureGlyph kind="database" />
            <strong>PostgreSQL</strong>
          </div>
        </div>
      </div>
    </article>
  );
}
