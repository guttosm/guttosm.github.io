import { useI18n } from '../../i18n/useI18n';
import { LOCALES } from '../../i18n/locales';
import { RotatingText } from '../ui/RotatingText';
import { Section } from '../ui/Section';
import { SectionHeader } from '../ui/SectionHeader';
import { ContactButtons } from './ContactButtons';
import { Craft } from './Craft';
import './Contact.css';

export function Contact() {
  const { messages, locale } = useI18n();
  const copy = messages.contact;
  const { before, words, after = '' } = copy.title;
  const allWords = new Intl.ListFormat(LOCALES[locale].htmlLang).format(words);

  return (
    <>
      <Section id="contact" className="contact">
        <SectionHeader
          section="contact"
          title={
            <>
              <span className="sr-only">{before + allWords + after}</span>
              <span className="contact-title" aria-hidden="true">
                <span>{before.trimEnd()}</span>{' '}
                <span className="contact-word">
                  {/* Every word is there, unseen, so the longest one keeps its room and no line ever breaks differently */}
                  {words.map((word) => (
                    <span key={word} className="contact-word__room">
                      <RotatingText words={[word]} />
                      {after}
                    </span>
                  ))}
                  <span className="contact-word__shown">
                    <RotatingText words={words} />
                    {after}
                  </span>
                </span>
              </span>
            </>
          }
        />
        <p className="contact-lead">{copy.lead}</p>
        <ContactButtons />
      </Section>
      <Craft />
    </>
  );
}
