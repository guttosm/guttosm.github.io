import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { dictionaries } from './i18n/dictionaries';
import type { Locale } from './i18n/locales';

function renderAt(path: string, locale?: Locale) {
  window.history.replaceState(null, '', path);
  return render(<App initialLocale={locale} />);
}

describe('App', () => {
  // These tests are about the pages; BootIntro.test.tsx covers the intro that plays over them
  beforeEach(() => sessionStorage.setItem('intro-seen', '1'));

  it('renders the home page in English', () => {
    renderAt('/', 'en');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Gustavo Moraes$/);
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Gustavo Moraes · Software Engineer');
  });

  it('opens each section as its own page from the menu', async () => {
    const user = userEvent.setup();
    renderAt('/', 'en');

    await user.click(screen.getByRole('link', { name: 'Experience' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Experience' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Experience' })).toHaveAttribute('aria-current', 'page');
    expect(window.location.pathname).toBe('/experience');
    expect(document.title).toBe('Experience · Gustavo Moraes');
  });

  it('brings the name into focus once, and decrypts the title of the skills', async () => {
    const user = userEvent.setup();
    const { container } = renderAt('/', 'en');
    const isFocusing = () => container.querySelector('h1 [data-playing]') !== null;
    expect(isFocusing()).toBe(true);
    await waitFor(() => expect(isFocusing()).toBe(false), { timeout: 5000 });

    await user.click(screen.getByRole('link', { name: 'Skills' }));
    const title = screen.getByRole('heading', { level: 1, name: /^Stack of Technologies/ });
    expect(title.querySelectorAll('.decrypted-text__letter')).toHaveLength(19);

    await user.click(within(screen.getByRole('banner')).getAllByRole('link')[0]);
    expect(screen.getByRole('heading', { level: 1, name: 'Gustavo Moraes' })).toBeInTheDocument();
    expect(isFocusing()).toBe(false);
  }, 10_000);

  it('switches language, then remembers and shares the choice', async () => {
    const user = userEvent.setup();
    renderAt('/about', 'en');

    await user.click(screen.getByRole('button', { name: 'Language: English' }));
    await user.click(screen.getByRole('button', { name: 'Nederlands' }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Ik bouw het, zet het live en houd het draaiend' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Taal: Nederlands' })).toHaveAttribute('aria-expanded', 'false');
    expect(document.documentElement.lang).toBe('nl');
    expect(localStorage.getItem('locale')).toBe('nl');
    expect(window.location.search).toBe('?lang=nl');
    // Links to other pages keep the language
    expect(screen.getByRole('link', { name: 'Vaardigheden' })).toHaveAttribute('href', '/skills?lang=nl');
  });

  it('opens a shared link in its language, with localized dates', () => {
    renderAt('/experience?lang=pt');

    expect(screen.getByRole('heading', { level: 1, name: 'Experiência' })).toHaveClass('sr-only');
    expect(screen.getByRole('link', { name: 'Experiência' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText(/Destaques de nove cargos/)).not.toBeInTheDocument();
    const companies = within(screen.getByRole('region', { name: 'Empresas' }));
    const label = companies.getByRole('heading', { level: 2, name: 'Empresas' });
    expect(label).toBeVisible();
    expect(label.compareDocumentPosition(companies.getAllByRole('list')[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(companies.getAllByRole('list')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Experiência' })).toHaveTextContent(/mar\.? de 2025/);
    expect(document.documentElement.lang).toBe('pt-BR');
    expect(document.title).toBe('Experiência · Gustavo Moraes');
  });

  it('uses the same SVG beside each company name in the timeline and the moving rows', () => {
    renderAt('/experience?lang=pt');
    const rowSources = new Set(Array.from(document.querySelectorAll<HTMLImageElement>('.company-rows img'), (img) => img.src));
    const timeline = document.querySelectorAll<HTMLImageElement>('.timeline .company-logo');
    expect(timeline.length).toBeGreaterThan(0);
    for (const logo of timeline) {
      expect(logo.src).toMatch(/\.svg$/);
      expect(rowSources.has(logo.src)).toBe(true);
      expect(logo.nextSibling?.textContent?.trim()).toBeTruthy();
      expect(logo.alt).toBe('');
    }
  });

  it('shows the infrastructure Terraform builds as the event-driven diagram', () => {
    renderAt('/', 'pt');
    const diagram = screen.getByRole('heading', { name: 'Arquitetura orientada a eventos' }).closest('article')!;
    const flow = within(diagram);
    const dashboard = within(screen.getByRole('region', { name: 'Arquitetura orientada a eventos' }));
    expect(dashboard.getAllByRole('heading', { level: 2 })).toHaveLength(1);
    expect(screen.queryByText('Painel de backend')).not.toBeInTheDocument();
    expect(dashboard.getAllByRole('article')).toHaveLength(1);
    expect(dashboard.queryByText(/Visão geral dos serviços|Requisições por segundo/)).not.toBeInTheDocument();
    expect(flow.queryByText(/JWT|Okta|PATCH/)).not.toBeInTheDocument();
    expect(flow.getByRole('heading', { name: 'Datadog' })).toBeVisible();
    expect(flow.queryByRole('button')).not.toBeInTheDocument();
    expect(flow.queryByText(/StockUpdated|no cabeçalho Authorization/i)).not.toBeInTheDocument();
    expect(diagram.querySelector('img')).toHaveAttribute('src', expect.stringMatching(/architecture-ground-2000\.webp$/));
    const names = Array.from(diagram.querySelectorAll('.architecture-names text'), (name) => name.textContent);
    expect(names).toEqual(expect.arrayContaining(['ALB', 'RDS', dictionaries.pt.about.delivery.architecture.brokers]));
    expect(flow.getByRole('img', { name: /Route 53, ALB.*RDS/ })).toBeInTheDocument();
  });

  it('shows sign-ins on a world map under the architecture, with every colour named', () => {
    renderAt('/', 'pt');
    const copy = dictionaries.pt.dashboard.identity;
    const panel = within(screen.getByRole('region', { name: dictionaries.pt.about.focus.identity.title }));
    expect(panel.getAllByRole('heading', { level: 2 })).toHaveLength(1);
    expect(panel.getByRole('img', { name: copy.mapLabel })).toBeInTheDocument();
    expect(panel.getByText(/ilustração com tráfego simulado/)).toBeInTheDocument();
    const legend = panel.getAllByRole('listitem').map((item) => item.textContent);
    expect(legend).toEqual([...Object.values(copy.cities), copy.rejected]);
    expect(panel.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows technologies as labeled icons without cluster dashboards', () => {
    const { container } = renderAt('/skills?lang=pt');
    const cards = container.querySelectorAll('.skill-card');
    expect(cards).toHaveLength(6);
    cards.forEach((card) => {
      within(card as HTMLElement).getAllByRole('listitem').forEach((skill) => {
        expect(skill.querySelector('img[alt=""]')).toHaveAttribute('src');
        expect(skill.textContent?.trim()).toBeTruthy();
      });
    });
    expect(screen.getByText('Kotlin')).toBeVisible();
    expect(screen.getByText('Spring Framework')).toBeVisible();
    expect(screen.queryByText(/^Spring (Boot|Cloud|Security)$/)).not.toBeInTheDocument();
    expect(container.querySelector('.magic-bento__bars')).toBeNull();
    expect(container.querySelectorAll('.skill-card-aws .skill-tag')).toHaveLength(9);
    expect(container.querySelectorAll('.skill-card-gcp .skill-tag')).toHaveLength(6);
    expect(screen.getByText('Java 23', { exact: true })).toBeVisible();
    expect(screen.queryByText('Java 17', { exact: true })).not.toBeInTheDocument();
    expect(container.querySelector('.magic-bento__flow, .magic-bento__hub, .magic-bento__shield')).toBeNull();
  });

  it('lists one phone number, the Dutch one, ready to call', () => {
    renderAt('/contact', 'pt');
    const phones = screen.getAllByRole('link').filter((link) => link.getAttribute('href')?.startsWith('tel:'));
    expect(phones.map((link) => link.getAttribute('href'))).toEqual(['tel:+31659038533']);
    expect(phones[0]).toHaveAccessibleName('+31 6 5903 8533');
  });

  it.each(['pt', 'en', 'nl'] as const)('keeps the About profile and focus areas without the pillars section in %s', (locale) => {
    renderAt('/about', locale);
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { level: 1 })).toBeVisible();
    expect(within(main.getAllByRole('list')[0]).getAllByRole('listitem')).toHaveLength(3);
    // The only controls on the page are those of the delivery showcase under the text
    const showcase = main.getByRole('region', { name: dictionaries[locale].about.delivery.title });
    expect(main.getAllByRole('button')).toEqual(within(showcase).getAllByRole('button'));
    expect(document.getElementById('technology-layers')).not.toBeInTheDocument();
  });

  it('shows a not-found page for unknown addresses', () => {
    renderAt('/nope', 'en');

    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
  });

  it('names the missing page in the terminal and links to the ones that exist', () => {
    renderAt('/blog/ol%C3%A1/?lang=pt');

    expect(screen.getByText('Error from server (NotFound): pages "blog/olá" not found')).toBeInTheDocument();
    const pages = within(screen.getByRole('navigation', { name: 'Páginas deste site' }));
    expect(pages.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/about?lang=pt',
      '/experience?lang=pt',
      '/skills?lang=pt',
      '/contact?lang=pt',
    ]);
  });

  it('copes with long and malformed addresses', () => {
    renderAt('/%E0%A4%A' + 'x'.repeat(200), 'en');

    expect(screen.getByText(/^Error from server/).textContent!.length).toBeLessThan(110);
  });

  it('toggles the color theme', async () => {
    const user = userEvent.setup();
    renderAt('/', 'en');

    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
  });
});
