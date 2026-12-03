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
