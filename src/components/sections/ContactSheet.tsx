import { profile } from '../../data/profile';
import { useClipboard } from '../../hooks/useClipboard';
import { useI18n } from '../../i18n/useI18n';
import { Icon } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { Picture3D } from '../ui/Picture3D';
import { ContactButtons } from './ContactButtons';
import './ContactSheet.css';

/** The badge prints the name in the site's own font and shows a photo, so those have to be there first. */
const loadBadge = async () => {
  const [{ badgeScene, loadPhoto }] = await Promise.all([
    import('../../scenes/badgeScene'),
    document.fonts.load('700 64px Sora').catch(() => {}),
    document.fonts.load('600 64px Sora').catch(() => {}),
  ]);
  return badgeScene(await loadPhoto());
};

/** What is on the turned plate: the contact details, and the badge that comes down in front of it. */
export function ContactSheet({ badgeDown }: { badgeDown: boolean }) {
  const { messages } = useI18n();
  const copy = messages.contact;
  const { copiedValue, copy: copyValue } = useClipboard();

  return (
    <div className="contact-sheet">
      <div className="contact-details">
        <h2>{messages.nav.contact}</h2>
        <ContactButtons />
        <dl>
          <div>
            <dt>{copy.fields.phone}</dt>
            <dd>
              <a href={'tel:' + profile.phone.replace(/[^+\d]/g, '')}>
                <Icon name="phone" size={16} />
                {profile.phone}
              </a>
              <IconButton
                size="sm"
                variant="ghost"
                icon={copiedValue === profile.phone ? 'check' : 'copy'}
                label={copy.copyField(copy.fields.phone)}
                onClick={() => void copyValue(profile.phone)}
              />
            </dd>
          </div>
          <div>
            <dt>{copy.fields.location}</dt>
            <dd>
              <Icon name="pin" size={16} />
              {copy.location}
            </dd>
          </div>
        </dl>
        <p className="sr-only" aria-live="polite">
          {copiedValue ? copy.copied : ''}
        </p>
      </div>
      <div className="contact-badge">
        <Picture3D
          image={import.meta.env.BASE_URL + 'contact-badge.webp'}
          // The anchor in badgeScene.ts, just above the picture
          hangsFrom="50% -9.21%"
          down={badgeDown}
          load={loadBadge}
          minWidth={961}
          loading="lazy"
        />
      </div>
    </div>
  );
}
