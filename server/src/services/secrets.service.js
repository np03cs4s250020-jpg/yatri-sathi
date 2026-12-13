import crypto from 'node:crypto';

// Keys are derived from JWT_SECRET (or TWO_STEP_SECRET, if set) with a separate label for each use,
// so a value made for one purpose can never be accepted for another.
function key(label) {
  const base = process.env.TWO_STEP_SECRET || process.env.JWT_SECRET;
  if (!base) throw new Error('JWT_SECRET is not set');
  return crypto.createHmac('sha256', base).update(`yatri-sathi:${label}`).digest();
}

/** Keyed hash for one-time codes and backup codes (never stored in plain text). */
export function hashSecret(value, context = '') {
  return crypto.createHmac('sha256', key('code-hash')).update(`${context}:${value}`).digest('hex');
}

/** Constant-time comparison of two hex hashes. */
export function sameHash(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

/** AES-256-GCM encryption for the authenticator app secret. Output: iv.tag.data (base64url). */
export function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key('totp-secret'), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}

export function decrypt(stored) {
  const [iv, tag, data] = stored.split('.').map((s) => Buffer.from(s, 'base64url'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', key('totp-secret'), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

/** A random 6-digit code, e.g. "048213". */
export function sixDigitCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

// No 0/O or 1/I/L, so codes are easy to read and type.
const BACKUP_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** A backup code like "K7QM-2XRP". */
export function backupCode() {
  const pick = () => BACKUP_ALPHABET[crypto.randomInt(0, BACKUP_ALPHABET.length)];
  const part = () => Array.from({ length: 4 }, pick).join('');
  return `${part()}-${part()}`;
}

/** Normalises what the user typed: upper case, no spaces or dashes. */
export function normaliseBackupCode(value) {
  return String(value)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/** HMAC signature for short-lived links (for example private document links on local storage). */
export function signLink(value) {
  return crypto.createHmac('sha256', key('private-link')).update(value).digest('base64url');
}

/** Constant-time check of a signLink() signature. */
export function checkLinkSignature(value, signature) {
  const expected = Buffer.from(signLink(value));
  const given = Buffer.from(String(signature || ''));
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
