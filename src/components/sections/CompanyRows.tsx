import { useEffect, useRef, useState } from 'react';
import { jobs } from '../../data/profile';
import { useI18n } from '../../i18n/useI18n';
import { CompanyLogo } from '../ui/CompanyLogo';
import './CompanyRows.css';

const organizations = jobs.flatMap(({ company, via }) => via ? [company, via] : [company]);
const companies = Array.from(new Map(organizations.map((org) => [org.name, org])).values());
const rows = [companies.filter((_, i) => i % 2 === 0), companies.filter((_, i) => i % 2 === 1)];

export function CompanyRows() {
  const { messages: { experience } } = useI18n();
  const ref = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);

  // The rows appear with all their logos in place, instead of each one popping up in a moving row
  useEffect(() => {
    let gone = false;
    const logos = Array.from(ref.current?.querySelectorAll('img') ?? []);
    void Promise.allSettled(logos.map((logo) => logo.decode?.())).then(() => {
      if (!gone) setReady(true);
    });
    return () => {
      gone = true;
    };
  }, []);

  return (
    <section ref={ref} className="company-rows" data-ready={ready || undefined} aria-labelledby="company-rows-title">
      <h2 id="company-rows-title">{experience.companies}</h2>
      {rows.map((row, i) => (
        <div className="company-lane" key={i}>
          <div className="company-track">
            {[0, 1].map((repeat) => (
              <ul className="company-sequence" key={repeat} aria-hidden={repeat === 1 || undefined}>
                {row.map((org) => (
                  <li key={org.name}><CompanyLogo org={org} size="strip" /><span>{org.name}</span></li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
