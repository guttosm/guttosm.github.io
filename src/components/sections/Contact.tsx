import { profile } from '../../data/profile';
import { useClipboard } from '../../hooks/useClipboard';
import { useI18n } from '../../i18n/useI18n';
import { ButtonLink } from '../ui/ButtonLink';
import { Highlight } from '../ui/Highlight';
import { Icon, type IconName } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { Picture3D } from '../ui/Picture3D';
import { Section } from '../ui/Section';
import { SectionHeader } from '../ui/SectionHeader';
import { StarBorder } from '../ui/StarBorder';
import './Contact.css';

interface ContactRow {
  key: string;
  label: string;
  value: string;
  href?: string;
  icon?: IconName;
  copyable?: boolean;
}

/** The badge prints the name in the site's own font, so that has to be there first. */
const loadBadge = async () => {
  const [{ createBadgeScene }] = await Promise.all([
    import('../../scenes/badgeScene'),
    document.fonts.load('700 64px Sora').catch(() => {}),
  ]);
  return createBadgeScene;
};

export function Contact() {
  const { messages } = useI18n();
  const copy = messages.contact;
  const clipboard = useClipboard();

  const rows: ContactRow[] = [
    { key: 'email', label: copy.fields.email, value: profile.email, icon: 'envelope', copyable: true },
    ...profile.phones.map(({ country, number }): ContactRow => ({
      key: 'phone-' + country,
      label: copy.fields.phone + ' · ' + country,
      value: number,
      href: 'tel:' + number.replace(/[^+\d]/g, ''),
      icon: 'phone',
      copyable: true,
    })),
    { key: 'github', label: copy.fields.github, value: profile.github.label, href: profile.github.url, icon: 'github' },
    { key: 'location', label: copy.fields.location, value: copy.location, icon: 'pin' },
  ];

  return (
    <Section id="contact" className="contact">
      <div className="contact-copy">
        <SectionHeader section="contact" title={<Highlight text={copy.title} />} />
        <p className="contact-lead">{copy.lead}</p>
        <div className="button-row">
          <ButtonLink
            href={`mailto:${profile.email}`}
            iconStart="envelope"
            starBorder={{ thickness: 1.5, sparkle: true }}
          >
            {copy.emailMe}
          </ButtonLink>
          <ButtonLink href={profile.linkedin.url} variant="secondary" iconStart="linkedin" external>
            {copy.linkedIn}
          </ButtonLink>
        </div>
      </div>

      <dl className="card contact-card star-border">
        <StarBorder stars={2} duration={10} glow={0.5} />
        {rows.map((row) => (
          <div key={row.key} className="contact-row">
            <dt>{row.label}</dt>
            <dd>
              {row.href ? (
                <a href={row.href} target={row.href.startsWith('https://') ? '_blank' : undefined} rel={row.href.startsWith('https://') ? 'noreferrer' : undefined} className="contact-link">
                  {row.icon && <Icon name={row.icon} size={16} />}
                  {row.value}
                </a>
              ) : (
                <span className="contact-link">
                  {row.icon && <Icon name={row.icon} size={16} />}
                  {row.value}
                </span>
              )}
              {row.copyable && (
                <IconButton
                  size="sm"
                  variant="ghost"
                  icon={clipboard.copiedValue === row.value ? 'check' : 'copy'}
                  label={copy.copyField(row.label)}
                  onClick={() => void clipboard.copy(row.value)}
                />
              )}
            </dd>
          </div>
        ))}
      </dl>

      <Picture3D
        className="contact-badge"
        image={import.meta.env.BASE_URL + 'contact-badge.webp'}
        load={loadBadge}
        minWidth={961}
        loading="lazy"
      />

      <p className="sr-only" aria-live="polite">
        {clipboard.copiedValue ? copy.copied : ''}
      </p>
    </Section>
  );
}
