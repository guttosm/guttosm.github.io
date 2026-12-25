import { FOCUS_AREA_IDS, type FocusAreaId, type SkillName } from '../../data/profile';
import { useI18n } from '../../i18n/useI18n';
import { accentAt } from '../../utils/accent';
import { BlurHighlight } from '../ui/BlurHighlight';
import { CardWheel } from '../ui/CardWheel';
import { Section } from '../ui/Section';
import { SectionHeader } from '../ui/SectionHeader';
import { TechnologyIcon } from '../ui/TechnologyIcon';
import { DeliveryShowcase } from './DeliveryShowcase';
import './About.css';

/** The technologies each focus text names, shown as logos under it. */
const FOCUS_TECHNOLOGIES: Record<FocusAreaId, readonly (SkillName | 'Java')[]> = {
  backends: ['Go', 'Kafka', 'Java'],
  identity: ['Okta', 'SAML', 'JWT', 'SCIM'],
  cloud: ['Jenkins', 'GitHub Actions', 'Kubernetes', 'Terraform', 'Helm'],
};

export function About() {
  const { messages } = useI18n();
  const copy = messages.about;

  return (
    <Section id="about" className="about">
      <CardWheel
        aside={
          <div className="about-copy">
            <SectionHeader section="about" title={copy.title} />
            <BlurHighlight className="about-lead" text={copy.lead} />
            {copy.body.map((paragraph) => (
              <p key={paragraph} className="muted blur-in">
                {paragraph}
              </p>
            ))}
          </div>
        }
        cards={FOCUS_AREA_IDS.map((id, index) => ({
          id,
          accent: accentAt(index),
          content: (
            <div className="focus-card">
              <h2>{copy.focus[id].title}</h2>
              <p className="muted">{copy.focus[id].text}</p>
              {/* Decorative: the text above already names each one */}
              <div className="focus-technologies" aria-hidden="true">
                {FOCUS_TECHNOLOGIES[id].map((name) => (
                  <span key={name} title={name}>
                    <TechnologyIcon name={name} size="sm" />
                  </span>
                ))}
              </div>
            </div>
          ),
        }))}
      />
      <DeliveryShowcase />
    </Section>
  );
}
