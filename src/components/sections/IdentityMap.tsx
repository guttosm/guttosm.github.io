import type { CSSProperties } from 'react';
import { MAP_CITIES, MAP_TARGET } from '../../data/identityMap';
import { useI18n } from '../../i18n/useI18n';
import { Icon } from '../ui/Icon';
import { WorldInteraction } from '../ui/WorldInteraction';
import './IdentityMap.css';

/** Sign-ins from around the world arriving at one identity platform. An illustration: the traffic is made up. */
export function IdentityMap() {
  const { messages } = useI18n();
  const copy = messages.dashboard.identity;
  const cities = MAP_CITIES.map((city) => ({ ...city, label: copy.cities[city.id] }));

  return (
    <section className="container home-dashboard" aria-labelledby="identity-map-title">
      <article id="identity-map" className="card home-dashboard__panel identity-map" data-reveal="">
        <h2 id="identity-map-title" className="kafka-heading">
          <Icon name="shield" /> {messages.about.focus.identity.title}
        </h2>
        <p className="identity-map__lead muted">{copy.lead}</p>
        <WorldInteraction sources={cities} target={MAP_TARGET} label={copy.mapLabel} />
        {/* Names every colour, because a phone-sized map has no room for the city names */}
        <ul className="identity-map__legend">
          {cities.map((city, index) => (
            <li key={city.id} style={{ '--swatch': `var(--city-${index + 1})` } as CSSProperties}>
              {city.label}
            </li>
          ))}
          <li style={{ '--swatch': 'var(--map-error)' } as CSSProperties}>{copy.rejected}</li>
        </ul>
      </article>
    </section>
  );
}
