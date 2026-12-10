import User from '../models/User.js';
import { AUTH_COOKIE, verifyToken } from '../services/token.service.js';

/**
 * Requires a valid auth cookie. Loads the user into req.user.
 * 401 when there is no valid token; 403 when the account is suspended.
 */
export async function requireAuth(req, res, next) {
  // Private responses must never be cached (so Back after logout shows nothing).
  res.set('Cache-Control', 'no-store');

  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return res.status(401).json({ error: 'Please log in to continue' });

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    // Signed out everywhere (for example after a password reset): older cookies stop working.
    if ((payload.sv ?? 0) !== (user.sessionVersion ?? 0)) {
      return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
    }
    if (user.isSuspended) {
      return res
        .status(403)
        .json({ error: 'Your account has been suspended. Please contact support.' });
    }
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Allows only the listed roles. Use after requireAuth:
 *   router.get('/summary', requireAuth, requireRole('admin'), handler)
 * Hosts, guides and admins must also have two-step sign-in turned on; until then they get
 * 403 with code TWO_STEP_SETUP_REQUIRED and the app sends them to the setup page.
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Please log in to continue' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }
    if (req.user.twoStepRequired() && !req.user.twoStep?.enabled) {
      return res.status(403).json({
        error: 'Please set up two-step sign-in to continue.',
        code: 'TWO_STEP_SETUP_REQUIRED',
      });
    }
    return next();
  };
}
