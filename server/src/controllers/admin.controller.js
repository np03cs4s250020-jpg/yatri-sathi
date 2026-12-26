import Dispute from '../models/Dispute.js';
import Listing from '../models/Listing.js';
import Report from '../models/Report.js';
import User from '../models/User.js';

const REVIEW_TARGET_MS = 2 * 24 * 60 * 60 * 1000; // hosts are told "within 2 working days"

/** GET /api/admin/summary: people by role, and how much is waiting in each queue (US-026). */
export async function getSummary(req, res, next) {
  try {
    const waiting = { role: { $in: ['host', 'guide'] }, 'verification.status': 'pending' };
    const [
      byRole,
      pendingVerification,
      overdueVerification,
      pendingListings,
      openDisputes,
      openReports,
    ] = await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.countDocuments(waiting),
      User.countDocuments({
        ...waiting,
        'verification.submittedAt': { $lt: new Date(Date.now() - REVIEW_TARGET_MS) },
      }),
      Listing.countDocuments({ status: 'pending' }),
      Dispute.countDocuments({ status: 'open' }),
      Report.countDocuments({ status: 'open' }),
    ]);
    const users = { traveller: 0, host: 0, guide: 0, admin: 0 };
    for (const { _id, count } of byRole) users[_id] = count;
    res.json({
      users,
      pendingVerification,
      overdueVerification,
      pendingListings,
      openDisputes,
      openReports,
    });
  } catch (err) {
    next(err);
  }
}
