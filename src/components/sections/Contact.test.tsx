import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dictionaries } from '../../i18n/dictionaries';
import { I18nProvider } from '../../i18n/I18nProvider';
import type { Locale } from '../../i18n/locales';
import { Contact } from './Contact';

const show = (locale: Locale = 'en') =>
  render(
    <I18nProvider initialLocale={locale}>
      <Contact />
    </I18nProvider>,
  );

const badgeAway = (container: HTMLElement) => container.querySelector('.contact-badge [data-away]') !== null;
const reading = (container: HTMLElement) => container.querySelector('.craft-points [data-reading] blockquote')?.textContent;

let top = 0;

/** A screen that accepts motion, where frames run at once. The stage is pinned for 1000 pixels. */
function motionScreen() {
  top = 0;
  class Observer {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', Observer);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const track = this.className === 'craft-track';
    return { top: track ? top : 0, bottom: top + 1800, width: 760, height: track ? 1800 : 800 } as DOMRect;
  });
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({ matches: query.startsWith('screen'), media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList,
  );
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => {
    run(0);
    return 0;
  });
}

function scrollTo(scrolled: number) {
  top = -scrolled;
  act(() => {
    fireEvent.scroll(window);
  });
}

describe('Contact', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ['en', "Let's build something secure, resilient, scalable, and performant"],
    ['pt', 'Vamos construir algo seguro, resiliente, escalável e performático'],
    ['nl', 'Laten we iets veiligs, veerkrachtigs, schaalbaars en snels bouwen'],
  ] as const)('says every word of the heading at once to screen readers in %s', (locale, name) => {
    const { container } = show(locale);

    const heading = screen.getByRole('heading', { level: 1, name });
    // The moving version keeps room for the longest word, so nothing jumps
    const rooms = Array.from(heading.querySelectorAll('.contact-word__room'), (room) => room.textContent);
    const { words, after = '' } = dictionaries[locale].contact.title;
    expect(rooms).toEqual(words.map((word) => word + after));
    expect(container.querySelector('.contact-title')).toHaveAttribute('aria-hidden', 'true');
  });

  it('has the phone number and the place once, on the sheet', () => {
    const { container } = show();
    const sheet = within(container.querySelector<HTMLElement>('.contact-sheet')!);

    expect(sheet.getByRole('heading', { level: 2, name: 'Contact' })).toBeInTheDocument();
    expect(sheet.getByRole('button', { name: 'Copy phone' })).toBeInTheDocument();
    expect(container.querySelectorAll('a[href^="tel:"]')).toHaveLength(1);
    expect(screen.getAllByText('Eindhoven, Netherlands')).toHaveLength(1);
  });

  it('shows everything at once where the scroll does not tell the story', () => {
    const { container } = show();

    expect(container.querySelector('[data-story]')).toBeNull();
    expect(container.querySelector('.craft-stage > [style]')).toBeNull();
    expect(container.querySelectorAll('.craft-points blockquote')).toHaveLength(3);
    expect(container.querySelector('.layer-stack [data-lit]')).toBeNull();
    expect(badgeAway(container)).toBe(false);
  });

  it('explains the layers one by one as the page scrolls', () => {
    motionScreen();
    const { container } = show();
    const { layers } = dictionaries.en.contact.craft;

    for (const [scrolled, id] of [[0, 'tests'], [250, 'code'], [500, 'delivery'], [250, 'code']] as const) {
      scrollTo(scrolled);
      expect(reading(container)).toBe(layers[id].quote);
      expect(container.querySelector('.layer-stack [data-lit]')).toHaveTextContent(layers[id].label);
    }
  });

  it('opens the stack and turns its top plate into the sheet as the page scrolls', () => {
    motionScreen();
    const { container } = show();
    const drawn = (part: string, property: string) =>
      Number(container.querySelector<HTMLElement>(part)!.style.getPropertyValue(property));

    expect(drawn('.craft-stack', '--open')).toBe(0);
    scrollTo(500);
    expect(drawn('.craft-stack', '--open')).toBe(1);
    expect(drawn('.craft-sheet', '--landed')).toBe(0);
    scrollTo(1000);
    expect(drawn('.craft-stack', '--landed')).toBe(1);
    expect(drawn('.craft-sheet', '--landed')).toBe(1);
    expect(drawn('.craft-sheet', '--details')).toBe(1);
  });

  it('stops following the scroll when it leaves the page', () => {
    motionScreen();
    const { unmount } = show();
    unmount();
    vi.mocked(window.requestAnimationFrame).mockClear();
    scrollTo(500);
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
  });

  it('drops the badge once the plate has turned, and pulls it up on the way back', () => {
    motionScreen();
    vi.useFakeTimers();
    const { container } = show();

    scrollTo(810);
    expect(badgeAway(container)).toBe(true);
    scrollTo(820);
    expect(badgeAway(container)).toBe(false);
    scrollTo(800);
    act(() => vi.runAllTimers());
    expect(badgeAway(container)).toBe(false);
    scrollTo(780);
    act(() => vi.runAllTimers());
    expect(badgeAway(container)).toBe(true);
  });

  it('goes to the sheet when the keyboard reaches it before it shows', () => {
    motionScreen();
    const { container } = show();
    const phone = container.querySelector<HTMLElement>('a[href^="tel:"]')!;
    vi.mocked(window.scrollTo).mockClear();

    fireEvent.focus(phone);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 1800 - window.innerHeight, behavior: 'instant' });

    vi.mocked(window.scrollTo).mockClear();
    scrollTo(1000);
    fireEvent.focus(phone);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});
