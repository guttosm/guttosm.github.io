import { profile } from '../../data/profile';
import { useI18n } from '../../i18n/useI18n';
import { ButtonLink } from '../ui/ButtonLink';
import { FoldSend } from '../ui/FoldSend';

/** The ways to reach me online. */
export function ContactButtons() {
  const copy = useI18n().messages.contact;

  return (
    <div className="button-row">
      <FoldSend
        href={`mailto:${profile.email}`}
        label={copy.emailMe}
        doneLabel={copy.emailReady}
        announcement={copy.emailOpening}
      />
      <ButtonLink href={profile.linkedin.url} variant="secondary" iconStart="linkedin" external>
        {copy.linkedIn}
      </ButtonLink>
      <ButtonLink href={profile.github.url} variant="secondary" iconStart="github" external>
        {copy.fields.github}
      </ButtonLink>
    </div>
  );
}
