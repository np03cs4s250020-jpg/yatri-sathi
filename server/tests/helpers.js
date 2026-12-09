import request from 'supertest';
import { outbox } from '../src/services/email.service.js';
import { AUTH_COOKIE, CHALLENGE_COOKIE, TRUSTED_COOKIE } from '../src/services/token.service.js';

/** Returns cookie `name` from a response as "name=value", ready to send back in a Cookie header. */
export function cookieFrom(res, name) {
  const raw = []
    .concat(res.headers['set-cookie'] || [])
    .find((c) => c.startsWith(`${name}=`) && !c.startsWith(`${name}=;`));
  return raw ? raw.split(';')[0] : undefined;
}

/** The auth cookie ("ys_token=...") from a response. */
export const authCookie = (res) => cookieFrom(res, AUTH_COOKIE);
export const challengeCookie = (res) => cookieFrom(res, CHALLENGE_COOKIE);
export const trustedCookie = (res) => cookieFrom(res, TRUSTED_COOKIE);

/** The last 6-digit code emailed to `email` (tests keep email in memory). */
export function lastCode(email) {
  const mail = outbox.filter((m) => m.to === email).at(-1);
  return mail?.text.match(/Your code: (\d{6})/)?.[1];
}

export const validTraveller = {
  name: 'Maya Traveller',
  email: 'maya@example.com',
  password: 'correct-horse-1',
  country: 'Australia',
};

/** Signs up and enters the emailed code. Returns the verify response (it carries the auth cookie). */
export async function signUp(app, details = validTraveller) {
  const reg = await request(app).post('/api/auth/register').send(details);
  if (reg.status !== 201) throw new Error(`sign-up failed: ${reg.status} ${reg.text}`);
  return request(app)
    .post('/api/auth/two-step/verify')
    .set('Cookie', challengeCookie(reg))
    .send({ code: lastCode(details.email.toLowerCase()) });
}
