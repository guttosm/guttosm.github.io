import datadogMark from '../assets/brands/datadog.svg';
import { skillGroups } from '../data/profile';

/** AWS marks come with their own coloured square. */
const AWS_ICONS = new Set(['EKS', 'ECR', 'Lambda', 'S3', 'SQS', 'SNS', 'Route 53', 'CloudFormation', 'X-Ray', 'AWS IAM']);
const SKILL_NAMES = new Set<string>(skillGroups.flatMap((group) => group.items));

/** Address of a technology's mark, or undefined when the site has none for that name. */
export function technologyIconUrl(name: string): string | undefined {
  if (name === 'Datadog') return datadogMark;
  const base = `${import.meta.env.BASE_URL}technology-icons/`;
  // Versions and editions share a mark: "Java 23", "Java EE", "Spring Boot"
  if (/^Java\b/.test(name)) return `${base}java.svg`;
  if (/^Spring\b/.test(name)) return `${base}spring-framework.svg`;
  if (!SKILL_NAMES.has(name)) return undefined;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${base}${slug}.svg`;
}

export const fillsTile = (name: string) => AWS_ICONS.has(name);
