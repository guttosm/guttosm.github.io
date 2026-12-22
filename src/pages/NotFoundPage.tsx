import { Link, useLocation } from 'react-router';
import { ButtonRouterLink } from '../components/ui/ButtonLink';
import { SECTION_IDS, sectionPath } from '../data/sections';
import { useLinkTo } from '../hooks/useLinkTo';
import { usePageTitle } from '../hooks/usePageTitle';
import { useI18n } from '../i18n/useI18n';
import './NotFoundPage.css';

const MAX_NAME = 48;

/** The address as the name of a page: "/blog/first%20post/" → "blog/first post". */
function requestedPage(pathname: string): string {
  let name = pathname;
  try {
    name = decodeURIComponent(pathname);
  } catch {
    // A malformed address is shown as it was typed
  }
  name = name.replace(/^\/+|\/+$/g, '');
  return name.length > MAX_NAME ? `${name.slice(0, MAX_NAME)}…` : name;
}

/** The missing page as Kubernetes would report it, followed by the pages that do exist. */
export function NotFoundPage() {
  const { messages } = useI18n();
  const { pathname } = useLocation();
  const linkTo = useLinkTo();
  const copy = messages.notFound;
  const name = requestedPage(pathname);
  usePageTitle(copy.title);

  return (
    <section className="not-found" aria-labelledby="not-found-title">
      <div className="container not-found-inner">
        <div className="not-found-copy">
          <h1 id="not-found-title">{copy.title}</h1>
          <p className="not-found-text">{copy.text}</p>
          <ButtonRouterLink to={linkTo('/')} iconStart="arrow" className="not-found-home">
            {copy.home}
          </ButtonRouterLink>
        </div>

        <div className="kubectl">
          {/* Says the same as the heading, in kubectl's words */}
          <div aria-hidden="true">
            <p className="kubectl-command">kubectl get page {name}</p>
            <p className="kubectl-error">Error from server (NotFound): pages &quot;{name}&quot; not found</p>
            <p className="kubectl-command">kubectl get pages</p>
            <p className="kubectl-row kubectl-head">
              <span>NAME</span>
              <span>STATUS</span>
            </p>
          </div>
          <nav aria-label={copy.pages}>
            <ul>
              {SECTION_IDS.map((id) => (
                <li key={id} className="kubectl-row">
                  <Link to={linkTo(sectionPath(id))}>{messages.nav[id]}</Link>
                  <span aria-hidden="true" className="kubectl-status">
                    Running
                  </span>
                </li>
              ))}
            </ul>
          </nav>
          <p aria-hidden="true" className="kubectl-command">
            <span className="kubectl-cursor" />
          </p>
        </div>
      </div>
    </section>
  );
}
