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

/** Where each role manages sign-in and security (two-step setup). */
export function securityPath(role) {
  if (role === 'admin') return '/admin/security';
  if (role === 'host' || role === 'guide') return '/host/security';
  return '/account/security';
}

/** Hosts, guides and admins must turn on two-step sign-in before using their dashboards. */
export function needsTwoStepSetup(user) {
  return Boolean(user?.twoStep?.required && !user.twoStep.enabled);
}
