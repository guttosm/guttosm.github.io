import { fillsTile, technologyIconUrl } from '../../utils/technologyIcon';
import './TechnologyIcon.css';

/**
 * A technology's mark on a rounded tile, so square, round and loose logos read as one set.
 * Decorative, since the name is always in the text beside it. Renders nothing for names without a mark.
 */
export function TechnologyIcon({ name, size = 'md' }: { name: string; size?: 'md' | 'sm' }) {
  const src = technologyIconUrl(name);
  if (!src) return null;
  return (
    <span className={`tech-icon tech-icon-${size}`} data-technology={name} data-fill={fillsTile(name) || undefined}>
      <img src={src} alt="" />
    </span>
  );
}
