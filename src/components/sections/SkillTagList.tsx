import datadogMark from '../../assets/brands/datadog.svg';
import type { SkillName } from '../../data/profile';

function iconUrl(name: SkillName) {
  if (name === 'Datadog') return datadogMark;
  const slug = name.startsWith('Java ') ? 'java' : name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return import.meta.env.BASE_URL + 'technology-icons/' + slug + '.svg';
}

export function SkillTagList({ items }: { items: readonly SkillName[] }) {
  return (
    <ul className="skill-tags">
      {items.map((name) => (
        <li key={name} className="skill-tag">
          <img className="skill-mark" data-technology={name} src={iconUrl(name)} alt="" width="30" height="30" />
          <span>{name}</span>
        </li>
      ))}
    </ul>
  );
}
