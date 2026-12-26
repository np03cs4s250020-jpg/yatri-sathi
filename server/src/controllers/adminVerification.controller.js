import mongoose from 'mongoose';
import User from '../models/User.js';
import { pageInfo } from '../services/pagination.service.js';
import { DEFAULT_LINK_SECONDS, privateStorage } from '../services/privateStorage.service.js';
import { nepalToday } from '../validators/verification.validators.js';
import { QUEUE_STATUSES } from '../validators/admin.validators.js';

// Which stored document each name in the URL stands for.
const DOCUMENTS = { front: 'idDocKey', back: 'idDocBackKey', licence: 'licenceDocKey' };
const WITH_KEYS = Object.values(DOCUMENTS)
  .map((k) => `+verification.${k}`)
  .join(' ');
const REVIEWED_ROLES = { $in: ['host', 'guide'] };

const dateOnly = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

/** One line of the queue. */
function queueItem(user) {
  const v = user.verification || {};
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    area: user.area || null,
    avatarUrl: user.avatarUrl || null,
    status: v.status,
    submittedAt: v.submittedAt || null,
    reviewedAt: v.reviewedAt || null,
    // Only the licence is new: this guide was approved before.
    renewal: v.status !== 'approved' && Boolean(v.approvedLicenceExpiry),
  };
}

/** Everything an admin needs to decide. Documents are listed by name, never by storage key. */
export function reviewDetail(user) {
  const v = user.verification || {};
  return {
    ...queueItem(user),
    email: user.email,
    joinedAt: user.createdAt,
    documents: Object.entries(DOCUMENTS)
      .filter(([, key]) => v[key])
      .map(([kind, key]) => ({ kind, type: v[key].endsWith('.pdf') ? 'pdf' : 'image' })),
    licence:
      user.role === 'guide'
        ? { number: v.licenceNo || null, expiry: dateOnly(v.licenceExpiry) }
        : null,
    rejectionReason: v.status === 'rejected' ? v.rejectionReason || null : null,
    reviewedBy: v.reviewedBy?.name || null,
  };
}

/** The host or guide with their document keys, or null for anyone else and for a malformed id. */
export async function findReviewed(id) {
  if (!mongoose.isValidObjectId(id)) return null;
  return User.findOne({ _id: id, role: REVIEWED_ROLES })
    .select(WITH_KEYS)
    .populate('verification.reviewedBy', 'name');
}

/** GET /api/admin/verifications?status=pending&page=1: waiting requests come oldest first. */
export async function listVerifications(req, res, next) {
  try {
    const status = req.query.status || 'pending';
    const grouped = await User.aggregate([
      { $match: { role: REVIEWED_ROLES, 'verification.status': { $in: QUEUE_STATUSES } } },
      { $group: { _id: '$verification.status', count: { $sum: 1 } } },
    ]);
    const counts = Object.fromEntries(QUEUE_STATUSES.map((s) => [s, 0]));
    for (const { _id, count } of grouped) counts[_id] = count;

    const { skip, size, ...paging } = pageInfo(counts[status], req.query.page);
    const users = await User.find({ role: REVIEWED_ROLES, 'verification.status': status })
      .sort(
        status === 'pending'
          ? { 'verification.submittedAt': 1, _id: 1 }
          : { 'verification.reviewedAt': -1, _id: -1 },
      )
      .skip(skip)
      .limit(size);
    res.json({ items: users.map(queueItem), counts, ...paging });
  } catch (err) {
    next(err);
  }
}

const NOT_FOUND = { error: 'There is no verification request for this person' };

/** GET /api/admin/verifications/:id */
export async function getVerification(req, res, next) {
  try {
    const user = await findReviewed(req.params.id);
    if (!user || user.verification.status === 'none') return res.status(404).json(NOT_FOUND);
    return res.json({ verification: reviewDetail(user) });
  } catch (err) {
    return next(err);
  }
}

/** GET /api/admin/verifications/:id/documents/:kind: a link that stops working after 5 minutes. */
export async function getDocumentLink(req, res, next) {
  try {
    const field = Object.hasOwn(DOCUMENTS, req.params.kind) ? DOCUMENTS[req.params.kind] : null;
    const user = field && (await findReviewed(req.params.id));
    const key = user?.verification?.[field];
    if (!key) return res.status(404).json({ error: 'This document was not found' });
    const url = await privateStorage().signedUrl(key, { expiresIn: DEFAULT_LINK_SECONDS });
    return res.json({ url, expiresInSeconds: DEFAULT_LINK_SECONDS });
  } catch (err) {
    return next(err);
  }
}

const ALREADY_DECIDED = {
  error: 'This request has changed or was already decided. Reload it to see the latest.',
};

/**
 * PATCH /api/admin/verifications/:id: { decision: approved | rejected, reason, submittedAt }.
 * Only a waiting request can be decided, once. Records who decided and when.
 */
export async function decideVerification(req, res, next) {
  try {
    const user = await findReviewed(req.params.id);
    if (!user || user.verification.status === 'none') return res.status(404).json(NOT_FOUND);
    const { decision, reason, submittedAt } = req.body;
    const v = user.verification;

    const seen = submittedAt ? new Date(submittedAt).getTime() : null;
    if (v.status !== 'pending' || (seen && seen !== v.submittedAt?.getTime())) {
      return res.status(409).json(ALREADY_DECIDED);
    }
    const approving = decision === 'approved';
    if (approving && user.role === 'guide' && !(dateOnly(v.licenceExpiry) >= nepalToday())) {
      return res.status(400).json({
        error: 'This licence has expired. Reject the request and ask for a renewed licence.',
      });
    }

    // The filter repeats the check, so two admins deciding at once can't both succeed.
    const updated = await User.findOneAndUpdate(
      {
        _id: user._id,
        'verification.status': 'pending',
        'verification.submittedAt': v.submittedAt,
      },
      {
        $set: {
          'verification.status': decision,
          'verification.reviewedBy': req.user._id,
          'verification.reviewedAt': new Date(),
          ...(approving ? {} : { 'verification.rejectionReason': reason }),
          ...(approving && user.role === 'guide'
            ? { 'verification.approvedLicenceExpiry': v.licenceExpiry }
            : {}),
        },
        ...(approving ? { $unset: { 'verification.rejectionReason': '' } } : {}),
      },
    );
    if (!updated) return res.status(409).json(ALREADY_DECIDED);
    return res.json({ verification: reviewDetail(await findReviewed(user._id)) });
  } catch (err) {
    return next(err);
  }
}
