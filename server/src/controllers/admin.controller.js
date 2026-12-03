import User from '../models/User.js';

/** Counts of users by role and of hosts/guides waiting for verification. */
export async function getSummary(req, res, next) {
  try {
    const [byRole, pendingVerification] = await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.countDocuments({ role: { $in: ['host', 'guide'] }, 'verification.status': 'pending' }),
    ]);
    const users = { traveller: 0, host: 0, guide: 0, admin: 0 };
    for (const { _id, count } of byRole) users[_id] = count;
    res.json({ users, pendingVerification });
  } catch (err) {
    next(err);
  }
}
