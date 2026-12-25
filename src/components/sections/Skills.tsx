import { skillGroups } from '../../data/profile';
import { useI18n } from '../../i18n/useI18n';
import { accentAt } from '../../utils/accent';
import { DecryptedText } from '../ui/DecryptedText';
import { MagicBento } from '../ui/MagicBento';
import { Section } from '../ui/Section';
import { SectionHeader } from '../ui/SectionHeader';
import { SkillTagList } from './SkillTagList';
import './Skills.css';

export function Skills() {
  const { messages: { skills } } = useI18n();

  return (
    <Section id="skills" className="stack-lg">
      <SectionHeader section="skills" title={<DecryptedText key={skills.title} text={skills.title} />} />
      <MagicBento
        columns={2}
        minCellWidth={350}
        gap={20}
        enableStars
        enableTilt
        items={skillGroups.map((group, index) => ({
          id: group.id,
          className: `skill-card skill-card-${group.id}`,
          content: (
            <>
              <h2>
                <span className={`swatch accent-${accentAt(index)}`} aria-hidden="true" />
                {skills.groups[group.id]}
              </h2>
              <SkillTagList items={group.items} />
            </>
          ),
        }))}
      />
      <div className="facts">
        {skills.facts.map((fact) => (
          <div key={fact.label} className="fact">
            <p className="fact-label">{fact.label}</p>
            <p className="fact-title">{fact.title}</p>
            <p className="fact-text">{fact.text}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}
