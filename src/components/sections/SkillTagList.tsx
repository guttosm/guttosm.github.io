import type { SkillName } from '../../data/profile';
import { TechnologyIcon } from '../ui/TechnologyIcon';

export function SkillTagList({ items }: { items: readonly SkillName[] }) {
  return (
    <ul className="skill-tags">
      {items.map((name) => (
        <li key={name} className="skill-tag">
          <TechnologyIcon name={name} />
          <span>{name}</span>
        </li>
      ))}
    </ul>
  );
}
