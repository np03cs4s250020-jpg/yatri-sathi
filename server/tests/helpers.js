import { AUTH_COOKIE } from '../src/services/token.service.js';

/** Returns the auth cookie ("ys_token=...") from a response, ready to send back as a Cookie header. */
export function authCookie(res) {
  const raw = []
    .concat(res.headers['set-cookie'] || [])
    .find((c) => c.startsWith(`${AUTH_COOKIE}=`));
  return raw ? raw.split(';')[0] : undefined;
}

export const validTraveller = {
  name: 'Maya Traveller',
  email: 'maya@example.com',
  password: 'correct-horse-1',
  country: 'Australia',
};
