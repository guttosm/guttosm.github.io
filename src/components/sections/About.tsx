import { FOCUS_AREA_IDS, type FocusAreaId, type SkillName } from '../../data/profile';
import { useI18n } from '../../i18n/useI18n';
import { accentAt, type Accent } from '../../utils/accent';
import { cx } from '../../utils/cx';
import { BlurHighlight } from '../ui/BlurHighlight';
import { CardWheel } from '../ui/CardWheel';
import { Icon, type IconName } from '../ui/Icon';
import { Section } from '../ui/Section';
import { SectionHeader } from '../ui/SectionHeader';
import { TechnologyIcon } from '../ui/TechnologyIcon';
import { DeliveryShowcase } from './DeliveryShowcase';
import './About.css';

const FOCUS_ICONS: Record<FocusAreaId, IconName> = {
  backends: 'flow',
  identity: 'shield',
  cloud: 'cloud',
};

/** The technologies each focus text names, shown on the card when the wheel gives it room. */
const FOCUS_TECHNOLOGIES: Record<FocusAreaId, readonly SkillName[]> = {
  backends: ['Go', 'Kafka'],
  identity: ['Okta'],
  cloud: ['Terraform', 'Datadog', 'Kubernetes', 'Helm'],
};

const FOCUS_ACCENTS = Object.fromEntries(FOCUS_AREA_IDS.map((id, index) => [id, accentAt(index)])) as Record<FocusAreaId, Accent>;

export function About() {
  const { messages } = useI18n();
  const copy = messages.about;

  return (
    <Section id="about" className="about">
      <CardWheel
        aside={(front) => {
          // The text marks the phrase whose card faces front, and takes its color
          const active = front === undefined ? undefined : FOCUS_AREA_IDS[front];
          return (
            <div className={cx('card about-copy', active && `accent-${FOCUS_ACCENTS[active]}`)} data-linked={active && ''}>
              <SectionHeader section="about" title={copy.title} />
              <BlurHighlight className="about-lead" text={copy.lead} accents={FOCUS_ACCENTS} active={active} />
              {copy.body.map((paragraph) => (
                <p key={paragraph} className="muted blur-in">
                  {paragraph}
                </p>
              ))}
            </div>
          );
        }}
        cards={FOCUS_AREA_IDS.map((id) => ({
          id,
          accent: FOCUS_ACCENTS[id],
          content: (
            <div className="focus-card">
              <span className="focus-icon">
                <Icon name={FOCUS_ICONS[id]} size={22} />
              </span>
              <div>
                <h2>{copy.focus[id].title}</h2>
                <p className="muted">{copy.focus[id].text}</p>
                {/* Not a list, so the cards stay the only list items */}
                <p className="focus-tags">
                  {FOCUS_TECHNOLOGIES[id].map((name) => (
                    <span key={name}>
                      <TechnologyIcon name={name} size="sm" />
                      {name}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          ),
        }))}
      />
      <DeliveryShowcase />
    </Section>
  );
}
