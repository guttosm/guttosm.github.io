import { useCallback, useState } from 'react';
import { profile } from '../../data/profile';
import { sectionPath } from '../../data/sections';
import { useLinkTo } from '../../hooks/useLinkTo';
import { useI18n } from '../../i18n/useI18n';
import { ButtonLink, ButtonRouterLink } from '../ui/ButtonLink';
import { Icon } from '../ui/Icon';
import { Picture3D } from '../ui/Picture3D';
import { TrueFocus } from '../ui/TrueFocus';
import { VaporText } from '../ui/VaporText';
import { HomeDashboard } from './HomeDashboard';
import './Hero.css';

const loadServer = () => import('../../scenes/serverScene').then((module) => module.createServerScene);

const NAME = [{ text: profile.firstName }, { text: profile.lastName, className: 'text-highlight' }];

/** The name comes into focus once each time the site is loaded, not every time Home is opened. */
let focused = false;
const wantsFocus = () => !focused && !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

export function Hero() {
  const [focusing, setFocusing] = useState(wantsFocus);
  // Coming into focus is its entrance then, so it does not also rise in like the rest
  const [entrance] = useState(focusing ? {} : { 'data-reveal': '', 'data-reveal-style': 'blur' });
  const endFocus = useCallback(() => {
    focused = true;
    setFocusing(false);
  }, []);
  const { messages } = useI18n();
  const linkTo = useLinkTo();
  const { hero } = messages;

  return (
    <section id="top" className="hero" aria-labelledby="hero-title">
      <div className="container hero-main">
        <div className="hero-copy">
          <p className="eyebrow" data-reveal="">{hero.eyebrow}</p>
          <h1 id="hero-title" {...entrance}>
            <VaporText paused={focusing}>
              <TrueFocus words={NAME} play={focusing} onDone={endFocus} />
            </VaporText>
          </h1>
          <p className="hero-intro" data-reveal="">{hero.intro}</p>
          <div className="button-row" data-reveal="">
            <ButtonRouterLink
              to={linkTo(sectionPath('experience'))}
              iconEnd="arrow"
              starBorder={{ thickness: 1.5, sparkle: true }}
            >
              {hero.viewExperience}
            </ButtonRouterLink>
            <ButtonLink href={profile.cvUrl} variant="secondary" iconStart="download" download>
              {hero.downloadCv}
            </ButtonLink>
          </div>
          <p className="hero-meta" data-reveal="">
            <Icon name="pin" size={16} /> {hero.location}
          </p>
        </div>
        <div className="hero-art" data-reveal="">
          <Picture3D
            className="hero-server"
            image={import.meta.env.BASE_URL + 'hero-server.webp'}
            firstFrame={import.meta.env.BASE_URL + 'hero-server-live.webp'}
            load={loadServer}
            minWidth={701}
          />
        </div>
      </div>

      <HomeDashboard />
    </section>
  );
}
