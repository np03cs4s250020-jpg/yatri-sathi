import { randomBytes } from 'node:crypto';
import { matchedData } from 'express-validator';
import { BAD_TYPE } from '../middleware/upload.middleware.js';
import User from '../models/User.js';
import { sniffImageType, toAvatar } from '../services/image.service.js';
import { storage } from '../services/storage.service.js';
import { publicUser } from './auth.controller.js';

const PROFILE_FIELDS = ['name', 'country', 'languages', 'bio'];
const HOST_FIELDS = ['area', 'experienceYears', 'regions'];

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
      if (field === 'regions') value = [...new Set(value)];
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

/** PATCH /api/users/me/host-profile — hosts and guides: the above plus area, experience and regions. */
export function updateHostProfile(req, res, next) {
  if ('regions' in req.body && req.user.role !== 'guide') {
    return res.status(400).json({
      error: 'Only trekking guides can add trekking regions',
      fields: { regions: 'Only trekking guides can add trekking regions' },
    });
  }
  return saveFields(req, res, next, [...PROFILE_FIELDS, ...HOST_FIELDS]);
}

/** PATCH /api/users/:id — only allowed for your own id; anyone else's profile is 403. */
export function updateById(req, res, next) {
  if (req.params.id !== String(req.user._id)) {
    return res.status(403).json({ error: 'You can only edit your own profile' });
  }
  return updateMe(req, res, next);
}

/** Deletes a stored photo; a failure is logged, never shown, since the new photo is already saved. */
async function deleteQuietly(key) {
  if (!key) return;
  try {
    await storage().deletePublic(key);
  } catch (err) {
    console.error(`Could not delete old photo ${key}:`, err.message);
  }
}

/** PUT /api/users/me/avatar — multipart field `photo`: JPG, PNG or WebP up to 5 MB. */
export async function uploadAvatar(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: 'Choose a photo to upload' });
    if (!sniffImageType(req.file.buffer)) return res.status(400).json({ error: BAD_TYPE });

    const webp = await toAvatar(req.file.buffer);
    const key = `avatars/${req.user.id}/${randomBytes(12).toString('hex')}.webp`;
    const url = await storage().putPublic(key, webp, 'image/webp');

    const user = await User.findById(req.user._id).select('+avatarKey');
    const oldKey = user.avatarKey;
    user.avatarUrl = url;
    user.avatarKey = key;
    await user.save();
    await deleteQuietly(oldKey);
    return res.json({ user: publicUser(user) });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    return next(err);
  }
}

/** DELETE /api/users/me/avatar — back to the initial. */
export async function removeAvatar(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('+avatarKey');
    const oldKey = user.avatarKey;
    user.avatarUrl = undefined;
    user.avatarKey = undefined;
    await user.save();
    await deleteQuietly(oldKey);
    return res.json({ user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
}
