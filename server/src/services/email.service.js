import nodemailer from 'nodemailer';
import {
  describeDevice,
  passwordChangedEmail,
  resetEmail,
  signInCodeEmail,
  signupCodeEmail,
} from './emailTemplates.js';

// How email is sent (EMAIL_DRIVER):
//   brevo: Brevo's HTTPS API (BREVO_API_KEY). Works on hosts that block SMTP ports, such as
//          Render's free plan.
//   smtp:  any SMTP server (SMTP_HOST...), for example Gmail or Amazon SES.
// Without a driver in development, the message is printed in the server console instead.
// In tests, messages are kept in `outbox` so tests can read the codes.

export const outbox = [];
let transport;

const DEFAULT_FROM = 'Yatri Sathi <yatrisathi.app@gmail.com>';
export const EMAIL_ASSETS_ROUTE = '/email-assets';
export const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

function emailDriver() {
  if (process.env.EMAIL_DRIVER) return process.env.EMAIL_DRIVER;
  return process.env.SMTP_HOST ? 'smtp' : null;
}

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      pool: true, // keep the connection open, so later emails skip the connect and login
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transport;
}

/** "Yatri Sathi <a@b.c>" -> { name: 'Yatri Sathi', email: 'a@b.c' } */
export function parseAddress(value) {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(value);
  return match ? { name: match[1] || undefined, email: match[2] } : { email: value.trim() };
}

/**
 * Brevo can't show inline (cid:) images, so the logo is linked from this site instead
 * (served at /email-assets). EMAIL_ASSET_URL can point at another copy of the site.
 */
function linkInlineImages(html, attachments = []) {
  const base = (process.env.EMAIL_ASSET_URL || process.env.CLIENT_URL || '').replace(/\/$/, '');
  let out = html;
  for (const a of attachments) {
    if (a.cid) out = out.replaceAll(`cid:${a.cid}`, `${base}${EMAIL_ASSETS_ROUTE}/${a.publicName}`);
  }
  return out;
}

export async function sendWithBrevo(
  { from, to, subject, text, html, attachments },
  { apiKey = process.env.BREVO_API_KEY, fetchFn = fetch } = {},
) {
  if (!apiKey) throw new Error('BREVO_API_KEY is not set');
  const res = await fetchFn(BREVO_URL, {
    method: 'POST',
    headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: parseAddress(from),
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html ? linkInlineImages(html, attachments) : undefined,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.json()).message || '';
    } catch {
      // not JSON
    }
    throw new Error(`Brevo refused the email (${res.status}${detail ? `: ${detail}` : ''})`);
  }
}

export async function sendEmail({ to, subject, text, html, attachments }) {
  if (process.env.NODE_ENV === 'test') {
    outbox.push({ to, subject, text, html, attachments });
    return;
  }
  const from = process.env.MAIL_FROM || DEFAULT_FROM;
  const driver = emailDriver();
  if (driver === 'brevo') return sendWithBrevo({ from, to, subject, text, html, attachments });
  if (driver === 'smtp') {
    await getTransport().sendMail({ from, to, subject, text, html, attachments });
    return;
  }
  if (driver) throw new Error(`Unknown EMAIL_DRIVER: ${driver}`);
  if (process.env.NODE_ENV === 'production') throw new Error('No email driver is set up');
  console.log(`\n[email to ${to}] ${subject}\n${text}\n`);
}

const SECURITY_PATH = { host: '/host/security', guide: '/host/security', admin: '/admin/security' };

/**
 * The 6-digit code email used at sign-up, sign-in and two-step setup.
 * Sign-up gets the welcome design; sign-in and setup get the quiet security design.
 */
export function sendCodeEmail({ to, name, code, purpose, minutes, role, userAgent }) {
  const mail =
    purpose === 'signup'
      ? signupCodeEmail({ name, code, minutes })
      : signInCodeEmail({
          code,
          minutes,
          purpose,
          device: describeDevice(userAgent),
          securityUrl: `${clientUrl()}${SECURITY_PATH[role] ?? '/account/security'}`,
        });
  return sendEmail({ to, ...mail });
}

function clientUrl() {
  return (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
}

/**
 * The reset link. The token goes after "#", so it is never sent to a server: it stays out of
 * access logs and out of the Referer header when the page loads fonts or images.
 */
export function sendResetEmail({ to, token, minutes }) {
  const url = `${clientUrl()}/reset-password#token=${token}`;
  return sendEmail({ to, ...resetEmail({ url, minutes }) });
}

export function sendPasswordChangedEmail({ to, userAgent }) {
  const mail = passwordChangedEmail({
    device: describeDevice(userAgent),
    resetUrl: `${clientUrl()}/forgot-password`,
  });
  return sendEmail({ to, ...mail });
}
