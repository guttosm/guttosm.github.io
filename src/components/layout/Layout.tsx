import { useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useReveal } from '../../hooks/useReveal';
import ClickSpark from '../ui/ClickSpark';
import { BootIntro } from './BootIntro';
import { Footer } from './Footer';
import { Nav } from './Nav';
import { SkipLink } from './SkipLink';
import './Layout.css';

const SPARK_COLORS = ['#8b5cf6', '#06b6d4', '#ec4899'];

/** The frame every page shares: header, main content and footer. */
export function Layout() {
  const { pathname, hash } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const lastPathname = useRef(pathname);
  // Pages fade in when the visitor moves to them; the one the site opens on is simply there
  const [shown, setShown] = useState({ pathname, moved: false });
  if (shown.pathname !== pathname) setShown({ pathname, moved: true });

  useReveal(mainRef, pathname);

  // Fragment targets are mounted by React after the browser initially resolves the URL.
  // Before the paint, or the new page would show for a moment at the old scroll position.
  useLayoutEffect(() => {
    const changedPage = lastPathname.current !== pathname;
    lastPathname.current = pathname;
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) {
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else if (changedPage) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      mainRef.current?.focus({ preventScroll: true });
    }
  }, [pathname, hash]);

  return (
    <>
      {/* Plays over the site on the first visit of a session; outside ClickSpark so it covers the sparks too */}
      <BootIntro />
      <ClickSpark
        selector="button, .button"
        sparkColor={SPARK_COLORS}
        sparkSize={12}
        sparkRadius={28}
        sparkCount={10}
        duration={450}
        zIndex={50}
        className="site-frame"
        style={{ height: 'auto' }}
      >
        <SkipLink />
        <Nav />
        <main id="main" ref={mainRef} tabIndex={-1} className="site-main">
          {/* Keyed by page, so each one fades in */}
          <div key={pathname} className={shown.moved ? 'page-enter' : undefined}>
            <Outlet />
          </div>
        </main>
        <Footer />
      </ClickSpark>
    </>
  );
}
