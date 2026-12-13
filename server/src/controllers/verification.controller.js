import { randomBytes } from 'node:crypto';
import User from '../models/User.js';
import { prepareDocument } from '../services/document.service.js';
import { privateStorage } from '../services/privateStorage.service.js';
import { publicUser } from './auth.controller.js';

// A new request can be sent only when there is nothing waiting for review.
const CAN_SUBMIT = ['none', 'rejected'];

/** What the host or guide sees about their own verification (never the storage keys). */
export function ownVerification(user) {
  const v = user.verification || {};
  return {
    status: v.status || 'none',
    submittedAt: v.submittedAt || null,
    reviewedAt: v.reviewedAt || null,
    rejectionReason: v.status === 'rejected' ? v.rejectionReason || null : null,
    idDocument: { front: Boolean(v.idDocKey), back: Boolean(v.idDocBackKey) },
  };
}

const loadWithKeys = (id) =>
  User.findById(id).select('+verification.idDocKey +verification.idDocBackKey');

/** Deletes stored documents; a failure is logged, never shown to the person. */
async function deleteQuietly(keys) {
  for (const key of keys.filter(Boolean)) {
    try {
      await privateStorage().deletePrivate(key);
    } catch (err) {
      console.error(`Could not delete private document ${key}:`, err.message);
    }
  }
}

/** GET /api/verification/me */
export async function getMine(req, res, next) {
  try {
    const user = await loadWithKeys(req.user._id);
    return res.json({ verification: ownVerification(user) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/verification/id — multipart `front` (required) and `back` (optional):
 * JPG, PNG or PDF up to 10 MB each. Stores them privately and sets the status to pending.
 */
export async function submitId(req, res, next) {
  const stored = [];
  try {
    const status = req.user.verification?.status || 'none';
    if (status === 'pending') {
      return res.status(409).json({ error: 'Your documents are already being reviewed' });
    }
    if (status === 'approved') {
      return res.status(409).json({ error: 'You are already verified' });
    }

    const front = req.files?.front?.[0];
    const back = req.files?.back?.[0];
    if (!front) {
      return res.status(400).json({
        error: 'Upload the front of your ID',
        fields: { front: 'Upload the front of your ID' },
      });
    }

    // Check every file before storing any of them.
    const docs = { front: await prepareDocument(front.buffer) };
    if (back) docs.back = await prepareDocument(back.buffer);

    const keys = {};
    for (const [side, doc] of Object.entries(docs)) {
      const key = `iddocs/${req.user.id}/${randomBytes(12).toString('hex')}.${doc.ext}`;
      await privateStorage().putPrivate(key, doc.body, doc.contentType);
      stored.push(key);
      keys[side] = key;
    }

    const before = await loadWithKeys(req.user._id);
    // Only moves to pending if nothing was submitted meanwhile (two tabs, a double click).
    const user = await User.findOneAndUpdate(
      { _id: req.user._id, 'verification.status': { $in: CAN_SUBMIT } },
      {
        $set: {
          'verification.status': 'pending',
          'verification.idDocKey': keys.front,
          ...(keys.back ? { 'verification.idDocBackKey': keys.back } : {}),
          'verification.submittedAt': new Date(),
        },
        $unset: {
          'verification.rejectionReason': '',
          'verification.reviewedBy': '',
          'verification.reviewedAt': '',
          ...(keys.back ? {} : { 'verification.idDocBackKey': '' }),
        },
      },
      { returnDocument: 'after' },
    ).select('+verification.idDocKey +verification.idDocBackKey');

    if (!user) {
      await deleteQuietly(stored);
      return res.status(409).json({ error: 'Your documents are already being reviewed' });
    }

    // The earlier, rejected documents are no longer needed.
    await deleteQuietly([before?.verification?.idDocKey, before?.verification?.idDocBackKey]);
    return res.status(201).json({ user: publicUser(user), verification: ownVerification(user) });
  } catch (err) {
    await deleteQuietly(stored);
    if (err.status === 400) return res.status(400).json({ error: err.message });
    return next(err);
  }
}
