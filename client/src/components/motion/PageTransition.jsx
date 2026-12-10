import { m } from 'motion/react';
import { useLocation } from 'react-router-dom';
import { EASE } from './tokens.js';

/**
 * Fades a page in when the route changes. `group` turns a path into the key that decides
 * what counts as a new page (for example, the two settings pages share their menu).
 */
export default function PageTransition({ group = (path) => path, className, children }) {
  const { pathname } = useLocation();
  return (
    <m.div
      key={group(pathname)}
      className={className}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
    >
      {children}
    </m.div>
  );
}
