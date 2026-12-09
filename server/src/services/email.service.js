import nodemailer from 'nodemailer';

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

export async function sendEmail({ to, subject, text, html }) {
  if (process.env.NODE_ENV === 'test') {
    outbox.push({ to, subject, text, html });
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
  });
}

const PURPOSE_LINES = {
  signup: 'Enter this code to confirm your email and finish creating your Yatri Sathi account.',
  login: 'Enter this code to finish signing in to Yatri Sathi.',
  setup: 'Enter this code to turn on two-step sign-in for your Yatri Sathi account.',
};

/** The 6-digit code email used at sign-up, sign-in and two-step setup. */
export function sendCodeEmail({ to, name, code, purpose, minutes }) {
  const line = PURPOSE_LINES[purpose] ?? PURPOSE_LINES.login;
  const text = [
    `Namaste ${name},`,
    '',
    line,
    '',
    `Your code: ${code}`,
    '',
    `It works for ${minutes} minutes and can be used once.`,
    'If you did not try to sign in, you can ignore this email. Someone may have typed your address by mistake.',
    '',
    'Yatri Sathi',
  ].join('\n');
  const html = `<div style="font-family: Arial, sans-serif; color: #0B1620; line-height: 1.5">
<p>Namaste ${escapeHtml(name)},</p><p>${line}</p>
<p style="font-size: 32px; font-weight: 700; letter-spacing: 8px; margin: 24px 0">${code}</p>
<p style="color: #56626C">It works for ${minutes} minutes and can be used once. If you did not try to sign in, you can ignore this email.</p>
<p>Yatri Sathi</p></div>`;
  return sendEmail({ to, subject: 'Your Yatri Sathi code', text, html });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
