/** Rules shown under a new password. The server checks them again. */
export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'Includes a number', test: (p) => /\d/.test(p) },
];

/** The first problem with a new password, in the server's words, or null. */
export function passwordProblem(p) {
  if (p.length < 8) return 'Password must be at least 8 characters';
  if (!/\d/.test(p)) return 'Include at least one number';
  return null;
}

/** 0–4: one point each for 8+ characters, a number, 12+ characters, and a symbol or mixed case. */
export function passwordStrength(p) {
  if (!p) return 0;
  return [
    p.length >= 8,
    /\d/.test(p),
    p.length >= 12,
    /[^A-Za-z0-9]/.test(p) || (/[a-z]/.test(p) && /[A-Z]/.test(p)),
  ].filter(Boolean).length;
}

export const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
