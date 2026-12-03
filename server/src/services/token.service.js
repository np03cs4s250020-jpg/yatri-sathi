import jwt from 'jsonwebtoken';

export const AUTH_COOKIE = 'ys_token';

function secret() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set');
  return process.env.JWT_SECRET;
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, secret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

export function verifyToken(token) {
  return jwt.verify(token, secret());
}

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE !== 'false',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function setAuthCookie(res, user) {
  res.cookie(AUTH_COOKIE, signToken(user), cookieOptions());
}

export function clearAuthCookie(res) {
  const { maxAge, ...options } = cookieOptions(); // eslint-disable-line no-unused-vars
  res.clearCookie(AUTH_COOKIE, options);
}
