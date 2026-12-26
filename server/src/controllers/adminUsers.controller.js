import mongoose from 'mongoose';
import Listing from '../models/Listing.js';
import User, { ROLES } from '../models/User.js';
import { licenceState } from '../services/licence.service.js';
import { pageInfo } from '../services/pagination.service.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function adminUserView(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    area: user.area || null,
    country: user.country || null,
    avatarUrl: user.avatarUrl || null,
    joinedAt: user.createdAt,
    emailVerified: user.emailVerified,
    verificationStatus: user.verification?.status ?? 'none',
    licenceState: user.role === 'guide' ? licenceState(user.verification) : null,
    twoStep: {
      enabled: Boolean(user.twoStep?.enabled),
      method: user.twoStep?.enabled ? user.twoStep.method : null,
    },
    isSuspended: user.isSuspended,
    suspendedAt: user.isSuspended ? user.suspendedAt || null : null,
  };
}

/** GET /api/admin/users?q=&role=&suspended=true&page=: search by name or email, newest first. */
export async function listUsers(req, res, next) {
  try {
    const { q, role, suspended, page } = req.query;
    const filter = {
      ...(role ? { role } : {}),
      ...(suspended === 'true' ? { isSuspended: true } : {}),
    };
    if (q?.trim()) {
      const match = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [{ name: match }, { email: match }];
    }

    const [total, byRole, suspendedCount] = await Promise.all([
      User.countDocuments(filter),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.countDocuments({ isSuspended: true }),
    ]);
    const counts = Object.fromEntries(ROLES.map((r) => [r, 0]));
    for (const { _id, count } of byRole) counts[_id] = count;
    counts.all = Object.values(counts).reduce((a, b) => a + b, 0);
    counts.suspended = suspendedCount;

    const { skip, size, ...paging } = pageInfo(total, page);
    const users = await User.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(size);
    res.json({ items: users.map(adminUserView), counts, ...paging });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/admin/users/:id/suspension: { suspended: true | false }. Admins can't suspend
 * themselves or each other. A suspended person is signed out everywhere, can't sign in, and their
 * listings leave the public pages; reactivating brings back the listings that were live. Sending
 * the same request again is safe, so a half-finished one can simply be repeated.
 */
export async function setSuspension(req, res, next) {
  try {
    const { id } = req.params;
    const { suspended } = req.body;
    const user = mongoose.isValidObjectId(id) ? await User.findById(id) : null;
    if (!user) return res.status(404).json({ error: 'We could not find this person' });
    if (user._id.equals(req.user._id)) {
      return res.status(403).json({ error: 'You can’t suspend your own account' });
    }
    if (user.role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts can’t be suspended' });
    }

    await User.updateOne(
      { _id: user._id, isSuspended: { $ne: suspended } },
      suspended
        ? {
            $set: { isSuspended: true, suspendedAt: new Date(), suspendedBy: req.user._id },
            $inc: { sessionVersion: 1 }, // old sessions stay signed out after reactivating too
          }
        : { $set: { isSuspended: false }, $unset: { suspendedAt: '', suspendedBy: '' } },
    );
    await Listing.updateMany({ owner: user._id }, { $set: { ownerSuspended: suspended } });
    return res.json({ user: adminUserView(await User.findById(user._id)) });
  } catch (err) {
    return next(err);
  }
}
