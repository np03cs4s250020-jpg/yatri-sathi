/** Where each role lands after signing up or logging in. */
export function roleHome(role) {
  if (role === 'admin') return '/admin';
  if (role === 'host' || role === 'guide') return '/host';
  return '/account';
}

export const ROLE_LABELS = {
  traveller: 'Traveller',
  host: 'Cultural host',
  guide: 'Trekking guide',
  admin: 'Admin',
};
