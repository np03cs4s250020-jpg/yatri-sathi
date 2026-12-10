import { matchedData } from 'express-validator';
import { publicUser } from './auth.controller.js';

const PROFILE_FIELDS = ['name', 'country', 'languages', 'bio'];

/** Copies only validated fields onto the user (so role, email or verification can never be set here). */
async function saveFields(req, res, next, allowed) {
  try {
    const data = matchedData(req, { locations: ['body'] });
    const user = req.user;
    for (const field of allowed) {
      if (!(field in req.body)) continue;
      if (req.body[field] === null) {
        user.set(field, undefined);
        continue;
      }
      let value = data[field];
      if (field === 'languages') {
        // Drop repeats, ignoring case ("English", "english").
        const seen = new Set();
        value = value.filter((l) => !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase()));
      }
      user.set(field, value);
    }
    await user.save();
    return res.json({ user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
}

/** PATCH /api/users/me — name, country, languages and bio. */
export function updateMe(req, res, next) {
  return saveFields(req, res, next, PROFILE_FIELDS);
}

/** PATCH /api/users/:id — only allowed for your own id; anyone else's profile is 403. */
export function updateById(req, res, next) {
  if (req.params.id !== String(req.user._id)) {
    return res.status(403).json({ error: 'You can only edit your own profile' });
  }
  return updateMe(req, res, next);
}
