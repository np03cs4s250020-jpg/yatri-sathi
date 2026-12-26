import { randomBytes } from 'node:crypto';
import User from '../models/User.js';
import { prepareDocument } from '../services/document.service.js';
import { canRenew, daysLeft, licenceState } from '../services/licence.service.js';
import { privateStorage } from '../services/privateStorage.service.js';
import { publicUser } from './auth.controller.js';

// A new request can be sent only when there is nothing waiting for review.
const CAN_SUBMIT = ['none', 'rejected'];

const dateOnly = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

/** What the host or guide sees about their own verification (never the storage keys). */
export function ownVerification(user) {
  const v = user.verification || {};
  return {
    status: v.status || 'none',
    submittedAt: v.submittedAt || null,
    reviewedAt: v.reviewedAt || null,
    rejectionReason: v.status === 'rejected' ? v.rejectionReason || null : null,
    idDocument: { front: Boolean(v.idDocKey), back: Boolean(v.idDocBackKey) },
    licence:
      user.role === 'guide'
        ? {
            number: v.licenceNo || null,
            expiry: dateOnly(v.licenceExpiry),
            document: Boolean(v.licenceDocKey),
            // About the licence our team last approved (US-028); null before the first approval.
            state: licenceState(v),
            approvedUntil: dateOnly(v.approvedLicenceExpiry),
            daysLeft: v.approvedLicenceExpiry ? daysLeft(v.approvedLicenceExpiry) : null,
          }
        : null,
    canRenew: canRenew(user),
  };
}

const KEYS = ['idDocKey', 'idDocBackKey', 'licenceDocKey'];
const loadWithKeys = (id) =>
  User.findById(id).select(KEYS.map((k) => `+verification.${k}`).join(' '));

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
 * Stops a second request before its upload is read: one at a time, and none once approved, except a guide
 * whose licence is about to expire or has expired.
 */
export function canSubmit(req, res, next) {
  const status = req.user.verification?.status || 'none';
  if (status === 'pending') {
    return res.status(409).json({ error: 'Your documents are already being reviewed' });
  }
  if (status === 'approved' && !canRenew(req.user)) {
    return res.status(409).json({ error: 'You are already verified' });
  }
  return next();
}

const PREFIX = { front: 'iddocs', back: 'iddocs', licence: 'licences' };

/**
 * POST /api/verification — multipart. Hosts and guides send `front` and, if their ID has one,
 * `back` (US-019). Guides also send `licence` with `licenceNo` and `licenceExpiry` (US-020).
 * JPG, PNG or PDF up to 10 MB each. Stores them privately and sets the status to pending.
 *
 * After a rejection, a document that is not sent again is kept, so a guide whose licence photo
 * was blurry only uploads the licence. A new front replaces the whole ID (front and back).
 *
 * A guide who was approved before sends only a renewed licence (US-028): their ID stays as checked,
 * so the badge they keep during the review always belongs to the person we checked.
 */
export async function submitRequest(req, res, next) {
  const stored = [];
  try {
    const isGuide = req.user.role === 'guide';
    const before = await loadWithKeys(req.user._id);
    const prev = before.verification || {};
    const files = {
      front: req.files?.front?.[0],
      back: req.files?.back?.[0],
      licence: req.files?.licence?.[0],
    };

    if (files.licence && !isGuide) {
      return res.status(400).json({ error: 'Only trekking guides add a licence' });
    }

    const renewing = isGuide && Boolean(prev.approvedLicenceExpiry);
    if (renewing && (files.front || files.back)) {
      return res
        .status(400)
        .json({ error: 'Your ID is already checked. Send only your renewed licence.' });
    }

    const fields = {};
    if (!files.front && (files.back || !prev.idDocKey))
      fields.front = 'Upload the front of your ID';
    if (isGuide && !files.licence && !prev.licenceDocKey) {
      fields.licence = 'Upload a photo of your licence';
    }
    if (renewing) {
      if (!files.licence && prev.status === 'approved') {
        fields.licence = 'Upload a photo of your renewed licence';
      }
      if (req.body.licenceExpiry <= dateOnly(prev.approvedLicenceExpiry)) {
        fields.licenceExpiry = 'Enter the expiry date of your renewed licence';
      }
    }
    if (Object.keys(fields).length) {
      return res.status(400).json({ error: Object.values(fields)[0], fields });
    }

    const licenceNo = isGuide ? req.body.licenceNo : undefined;
    const licenceExpiry = isGuide ? new Date(`${req.body.licenceExpiry}T00:00:00Z`) : undefined;
    const sameLicence =
      !isGuide ||
      (licenceNo === prev.licenceNo && dateOnly(licenceExpiry) === dateOnly(prev.licenceExpiry));
    if (!files.front && !files.licence && sameLicence) {
      return res.status(400).json({
        error: 'Upload the document our team asked for, or correct your licence details',
      });
    }

    // Check every file before storing any of them.
    const docs = {};
    for (const [field, file] of Object.entries(files)) {
      if (file) docs[field] = await prepareDocument(file.buffer);
    }

    const keys = {};
    for (const [field, doc] of Object.entries(docs)) {
      const key = `${PREFIX[field]}/${req.user.id}/${randomBytes(12).toString('hex')}.${doc.ext}`;
      await privateStorage().putPrivate(key, doc.body, doc.contentType);
      stored.push(key);
      keys[field] = key;
    }

    // Only moves to pending if nothing was submitted meanwhile (two tabs, a double click).
    const user = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        'verification.status': { $in: renewing ? [...CAN_SUBMIT, 'approved'] : CAN_SUBMIT },
      },
      {
        $set: {
          'verification.status': 'pending',
          'verification.submittedAt': new Date(),
          ...(keys.front ? { 'verification.idDocKey': keys.front } : {}),
          ...(keys.back ? { 'verification.idDocBackKey': keys.back } : {}),
          ...(keys.licence ? { 'verification.licenceDocKey': keys.licence } : {}),
          ...(isGuide
            ? { 'verification.licenceNo': licenceNo, 'verification.licenceExpiry': licenceExpiry }
            : {}),
        },
        $unset: {
          'verification.rejectionReason': '',
          'verification.reviewedBy': '',
          'verification.reviewedAt': '',
          // A new ID without a back (a passport) must not keep the old ID's back.
          ...(keys.front && !keys.back ? { 'verification.idDocBackKey': '' } : {}),
        },
      },
      { returnDocument: 'after' },
    ).select(KEYS.map((k) => `+verification.${k}`).join(' '));

    if (!user) {
      await deleteQuietly(stored);
      return res.status(409).json({ error: 'Your documents are already being reviewed' });
    }

    // Documents that were replaced are no longer needed.
    await deleteQuietly([
      ...(keys.front ? [prev.idDocKey, prev.idDocBackKey] : []),
      ...(keys.licence ? [prev.licenceDocKey] : []),
    ]);
    return res.status(201).json({ user: publicUser(user), verification: ownVerification(user) });
  } catch (err) {
    await deleteQuietly(stored);
    if (err.status === 400) return res.status(400).json({ error: err.message });
    return next(err);
  }
}
