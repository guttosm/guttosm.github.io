import { Link, useLocation } from 'react-router';
import { useLinkTo } from '../../hooks/useLinkTo';
import { useI18n } from '../../i18n/useI18n';
import { profile } from '../../data/profile';
import './Footer.css';

export function Footer() {
  const { pathname } = useLocation();
  const linkTo = useLinkTo();
  const { messages } = useI18n();
  const showContact = /^\/(experience|skills)\/?$/.test(pathname);

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <span>
          © {new Date().getFullYear()} {profile.shortName}
        </span>
        {showContact && <Link to={linkTo('/contact')}>{messages.nav.contact}</Link>}
      </div>
    </footer>
  );
}
