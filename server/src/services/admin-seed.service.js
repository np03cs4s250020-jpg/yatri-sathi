import User from '../models/User.js';

export class SeedError extends Error {}

/**
 * Creates the admin account, or updates its name and password if it already exists.
 * Admins can only be created here, never through public sign-up.
 */
export async function seedAdmin({ name = 'Yatri Sathi Admin', email, password } = {}) {
  if (!email || !password) {
    throw new SeedError('Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env first.');
  }
  if (password.length < 12) {
    throw new SeedError('ADMIN_PASSWORD must be at least 12 characters.');
  }
  const normalisedEmail = email.trim().toLowerCase();

  const existing = await User.findOne({ email: normalisedEmail });
  if (existing && existing.role !== 'admin') {
    throw new SeedError(
      `${normalisedEmail} already belongs to a ${existing.role} account. Use a different ADMIN_EMAIL.`,
    );
  }

  const otherAdmins = await User.countDocuments({ role: 'admin', email: { $ne: normalisedEmail } });
  if (otherAdmins > 0) {
    throw new SeedError(
      'Another admin account already exists. Remove it first if you want to replace it.',
    );
  }

  const admin = existing ?? new User({ email: normalisedEmail, role: 'admin', country: 'Nepal' });
  admin.name = name;
  admin.password = password;
  admin.isSuspended = false;
  await admin.save();
  return { admin, created: !existing };
}
