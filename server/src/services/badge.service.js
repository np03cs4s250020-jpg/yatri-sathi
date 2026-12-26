const month = (d) => new Date(d).toISOString().slice(0, 7);

/**
 * The verified badge travellers see, or null when there is none (US-024):
 *   { kind: 'host' }                             ID checked
 *   { kind: 'guide', validUntil: '2028-03' }     ID and licence checked
 * This is all that is public: the licence number and the documents never leave the admin pages.
 */
export function badgeFor(user) {
  const v = user.verification;
  if (user.isSuspended || v?.status !== 'approved') return null;
  if (user.role === 'host') return { kind: 'host' };
  if (user.role === 'guide' && v.licenceExpiry) {
    return { kind: 'guide', validUntil: month(v.licenceExpiry) };
  }
  return null;
}
