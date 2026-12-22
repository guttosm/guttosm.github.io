import { useRef } from 'react';
import { jobs } from '../../data/profile';
import { sectionTitleId } from '../../data/sections';
import type { Org } from '../../data/types';
import { useScrollFill } from '../../hooks/useScrollFill';
import { useI18n } from '../../i18n/useI18n';
import { accentAt } from '../../utils/accent';
import { Collapsible } from '../ui/Collapsible';
import { CompanyLogo } from '../ui/CompanyLogo';
import { Section } from '../ui/Section';
import { TagList } from '../ui/TagList';
import { CompanyRows } from './CompanyRows';
import './Experience.css';

function OrgName({ org }: { org: Org }) {
  if (!org.url) return <>{org.name}</>;
  return (
    <a className="org-link" href={org.url} target="_blank" rel="noreferrer">
      {org.name}
    </a>
  );
}

export function Experience() {
  const { locale, messages, formatPeriod } = useI18n();
  const copy = messages.experience;
  const timelineRef = useRef<HTMLOListElement>(null);
  useScrollFill(timelineRef);

  return (
    <Section id="experience" className="stack-lg">
      <h1 className="sr-only" id={sectionTitleId('experience')}>{copy.title}</h1>
      <CompanyRows />
      <ol ref={timelineRef} className="timeline">
        {jobs.map((job, index) => {
          const { role, place, summary, text } = copy.jobs[job.id];
          return (
            <li key={job.id} className="timeline-item">
              <span className={`timeline-dot accent-${accentAt(index)}`} data-fill-mark="" aria-hidden="true" />
              <div className="timeline-when" data-reveal="" data-reveal-style="dim">
                <p className="timeline-period">{formatPeriod(job.start, job.end)}</p>
                <p className="muted small">{place}</p>
                {job.via && (
                  <p className="muted small">
                    {copy.via}{' '}
                    <span className="timeline-partner">
                      <CompanyLogo org={job.via} size="sm" />
                      <OrgName org={job.via} />
                    </span>
                  </p>
                )}
              </div>
              <div className="timeline-body" data-reveal="" data-reveal-style="dim">
                <div className="job-head">
                  <CompanyLogo org={job.company} />
                  <h2>
                    <OrgName org={job.company} /> <span className="job-role">{role}</span>
                  </h2>
                </div>
                {summary && <p className="job-summary">{summary}</p>}
                <Collapsible
                  id={`job-${job.id}`}
                  moreLabel={copy.showMore}
                  lessLabel={copy.showLess}
                  contentKey={locale}
                  hidePreview={Boolean(summary)}
                >
                  {text.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </Collapsible>
                {job.tags.length > 0 && <TagList items={job.tags} variant="outline" />}
              </div>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
