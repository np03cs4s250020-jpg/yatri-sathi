import { licenceState } from './licence.service.js';

const month = (d) => new Date(d).toISOString().slice(0, 7);

/**
 * The verified badge travellers see, or null when there is none (US-024):
 *   { kind: 'host' }                             ID checked
 *   { kind: 'guide', validUntil: '2028-03' }     ID and licence checked
 * This is all that is public: the licence number and the documents never leave the admin pages.
 *
 * A guide's badge follows the last licence our team approved, checked on every read (US-028): it
 * goes the day after that licence expires, and stays while a renewal sent early is being reviewed.
 */
export function badgeFor(user, now = new Date()) {
  const v = user.verification;
  if (!v || user.isSuspended) return null;
  if (user.role === 'host') return v.status === 'approved' ? { kind: 'host' } : null;
  if (user.role === 'guide' && ['valid', 'expiring'].includes(licenceState(v, now))) {
    return { kind: 'guide', validUntil: month(v.approvedLicenceExpiry) };
  }
  return null;
}
