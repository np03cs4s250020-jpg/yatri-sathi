import { nepalToday } from '../validators/verification.validators.js';

export const REMIND_DAYS = 30; // guides are reminded, and can renew, from this many days before

const DAY_MS = 86_400_000;
const dateOnly = (d) => new Date(d).toISOString().slice(0, 10);

/** Calendar days left in Nepal: 0 on the last valid day, negative once the licence has expired. */
export function daysLeft(expiry, now = new Date()) {
  return (Date.parse(dateOnly(expiry)) - Date.parse(nepalToday(now))) / DAY_MS;
}

/** 'valid', 'expiring' (within 30 days) or 'expired'; null when no licence was ever approved. */
export function licenceState(verification, now = new Date()) {
  if (!verification?.approvedLicenceExpiry) return null;
  const days = daysLeft(verification.approvedLicenceExpiry, now);
  if (days < 0) return 'expired';
  return days <= REMIND_DAYS ? 'expiring' : 'valid';
}

/** True once an approved guide's licence is close to its expiry, or past it. */
export function canRenew(user, now = new Date()) {
  const v = user.verification;
  return (
    user.role === 'guide' &&
    v?.status === 'approved' &&
    ['expiring', 'expired'].includes(licenceState(v, now))
  );
}
