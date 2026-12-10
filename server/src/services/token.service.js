import jwt from 'jsonwebtoken';

export const AUTH_COOKIE = 'ys_token';
export const CHALLENGE_COOKIE = 'ys_challenge'; // pending second step (30 min)
export const TRUSTED_COOKIE = 'ys_trusted'; // "trust this device for 30 days"

const DAY = 24 * 60 * 60 * 1000;
export const TRUSTED_DAYS = 30;

function secret() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set');
  return process.env.JWT_SECRET;
}

// Every token carries a `typ`, and each reader checks it, so a challenge or trusted-device token
// can never be used as a session.
export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, typ: 'session', sv: user.sessionVersion ?? 0 },
    secret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    },
  );
}

export function verifyToken(token, typ = 'session') {
  const payload = jwt.verify(token, secret());
  if (payload.typ !== typ) throw new jwt.JsonWebTokenError('wrong token type');
  return payload;
}

export function cookieOptions(maxAge = 7 * DAY, path = '/') {
  return {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE !== 'false',
    sameSite: 'lax',
    path,
    maxAge,
  };
}

function clearOptions(path = '/') {
  const { maxAge, ...options } = cookieOptions(undefined, path); // eslint-disable-line no-unused-vars
  return options;
}

export function setAuthCookie(res, user) {
  res.cookie(AUTH_COOKIE, signToken(user), cookieOptions());
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, clearOptions());
}

// The challenge and trusted-device cookies are only sent to the auth API.
const AUTH_PATH = '/api/auth';

export function setChallengeCookie(res, challenge) {
  const token = jwt.sign({ cid: challenge.id, typ: 'challenge' }, secret(), { expiresIn: '30m' });
  res.cookie(CHALLENGE_COOKIE, token, cookieOptions(30 * 60 * 1000, AUTH_PATH));
}

export function readChallengeId(req) {
  const token = req.cookies?.[CHALLENGE_COOKIE];
  if (!token) return null;
  try {
    return verifyToken(token, 'challenge').cid;
  } catch {
    return null;
  }
}

export function clearChallengeCookie(res) {
  res.clearCookie(CHALLENGE_COOKIE, clearOptions(AUTH_PATH));
}

export function setTrustedCookie(res, user) {
  const token = jwt.sign(
    { sub: user.id, typ: 'trusted', v: user.twoStep?.trustVersion ?? 0 },
    secret(),
    { expiresIn: `${TRUSTED_DAYS}d` },
  );
  res.cookie(TRUSTED_COOKIE, token, cookieOptions(TRUSTED_DAYS * DAY, AUTH_PATH));
}

/** True when this browser was trusted by this user, and two-step has not changed since. */
export function isTrustedDevice(req, user) {
  const token = req.cookies?.[TRUSTED_COOKIE];
  if (!token) return false;
  try {
    const payload = verifyToken(token, 'trusted');
    return payload.sub === user.id && payload.v === (user.twoStep?.trustVersion ?? 0);
  } catch {
    return false;
  }
}
