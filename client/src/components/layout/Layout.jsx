import { Outlet } from 'react-router-dom';
import PageTransition from '../motion/PageTransition.jsx';
import SiteFooter from './SiteFooter.jsx';
import SiteHeader from './SiteHeader.jsx';

// The settings pages animate inside their own layout, so switching between them keeps the menu still.
const settingsGroup = (path) => (path.startsWith('/account/') ? '/account/settings' : path);

/** Public and traveller pages: white header, page content, dark footer. */
export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <PageTransition className="flex-1" group={settingsGroup}>
        <Outlet />
      </PageTransition>
      <SiteFooter />
    </div>
  );
}
