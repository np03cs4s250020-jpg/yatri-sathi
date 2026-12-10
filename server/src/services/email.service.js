import nodemailer from 'nodemailer';
import {
  describeDevice,
  passwordChangedEmail,
  resetEmail,
  signInCodeEmail,
  signupCodeEmail,
} from './emailTemplates.js';

// Sends email through SMTP when SMTP_HOST is set (e.g. Amazon SES SMTP or a test inbox such as
// Mailtrap). Without SMTP in development, the message is printed in the server console instead.
// In tests, messages are kept in `outbox` so tests can read the codes.

export const outbox = [];
let transport;

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transport;
}

export async function sendEmail({ to, subject, text, html, attachments }) {
  if (process.env.NODE_ENV === 'test') {
    outbox.push({ to, subject, text, html, attachments });
    return;
  }
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV === 'production') throw new Error('SMTP_HOST is not set');
    console.log(`\n[email to ${to}] ${subject}\n${text}\n`);
    return;
  }
  await getTransport().sendMail({
    from: process.env.MAIL_FROM || 'Yatri Sathi <no-reply@yatrisathi.example>',
    to,
    subject,
    text,
    html,
    attachments,
  });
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
