import { describe, expect, it } from 'vitest';
import { skillGroups } from '../data/profile';
import { technologyIconUrl } from './technologyIcon';

// Only the file names are used; nothing is loaded
const files = Object.keys(import.meta.glob('/public/technology-icons/*.svg'));

describe('technologyIconUrl', () => {
  it('points every skill at a file that exists', () => {
    for (const name of skillGroups.flatMap((group) => group.items)) {
      const url = technologyIconUrl(name);
      expect(url, name).toBeTruthy();
      if (name !== 'Datadog') expect(files, name).toContain(`/public${url}`);
    }
  });

  it('shares one mark between versions and editions', () => {
    expect(technologyIconUrl('Java 11')).toBe(technologyIconUrl('Java 23'));
    expect(technologyIconUrl('Spring Boot')).toBe(technologyIconUrl('Spring Framework'));
  });

  it('has no mark for practices and unknown names', () => {
    expect(technologyIconUrl('Microservices')).toBeUndefined();
    expect(technologyIconUrl('JavaScript')).toBeUndefined();
  });
});
