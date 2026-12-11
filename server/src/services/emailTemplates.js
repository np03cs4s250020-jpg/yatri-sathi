// Email layout and templates that display reliably in Gmail, Outlook, Apple Mail and phone apps:
// tables and inline styles only (no flexbox, grid, SVG or background images), 600px wide and
// fluid below that, 48px buttons, and a plain-text version of every email.
// The Sathi logo is sent as an inline attachment (cid:). The Brevo sender links the same file
// from /email-assets instead, because Brevo can't send cid: images.

import { fileURLToPath } from 'node:url';

const LOGO_PATH = fileURLToPath(new URL('../assets/email/sathi-logo.png', import.meta.url));
const LOGO_CID = 'sathi-logo@yatrisathi';

const C = {
  ink: '#0B1620',
  ink2: '#2A3A46',
  slate: '#56626C',
  mist: '#F3F5F4',
  line: '#E3E8EA',
  gold: '#FFB224',
  goldTint: '#FFF4DE',
  goldText: '#7A4E00',
  warnTint: '#FDF1E2',
  warn: '#A85A06',
  errTint: '#FBEAEA',
  err: '#C0262D',
};
const HEAD = "'Bricolage Grotesque','Helvetica Neue',Helvetica,Arial,sans-serif";
const BODY = "Geist,'Helvetica Neue',Helvetica,Arial,sans-serif";
const NEPALI = "'Anek Devanagari','Noto Sans Devanagari',Mukta,sans-serif";
const FONTS =
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700&family=Geist:wght@400;600&family=Anek+Devanagari:wght@600&display=swap';

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const table = (inner, style = '', width = '100%') =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="${width}" style="border-collapse:separate;${style}">${inner}</table>`;

// ---------------------------------------------------------------- blocks

const eyebrow = (text) =>
  `<p style="margin:0;font-family:${BODY};font-size:12px;line-height:16px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:${C.slate}">${text}</p>`;

const heading = (text) =>
  `<h1 class="h1" style="margin:12px 0 0;font-family:${HEAD};font-size:32px;line-height:36px;font-weight:700;letter-spacing:-0.6px;color:${C.ink}">${text}</h1>`;

const para = (text, top = 12) =>
  `<p style="margin:${top}px 0 0;font-family:${BODY};font-size:16px;line-height:24px;color:${C.ink2}">${text}</p>`;

const small = (text, top = 12) =>
  `<p style="margin:${top}px 0 0;font-family:${BODY};font-size:13px;line-height:20px;color:${C.slate}">${text}</p>`;

const codeBox = (code) =>
  `<div style="margin-top:20px">${table(
    `<tr><td align="center" bgcolor="${C.mist}" style="background:${C.mist};border-radius:16px;padding:20px 12px">` +
      `<span style="font-family:${HEAD};font-size:40px;line-height:44px;font-weight:700;letter-spacing:10px;color:${C.ink}">${code.slice(0, 3)} ${code.slice(3)}</span></td></tr>`,
  )}</div>`;

function facts(rows) {
  const tr = rows
    .map(([k, v], i) => {
      const top = i ? `border-top:1px solid ${C.line};` : '';
      return (
        `<tr><td style="${top}padding:12px 16px 12px 0;font-family:${BODY};font-size:14px;line-height:20px;color:${C.slate};vertical-align:top;width:38%">${k}</td>` +
        `<td style="${top}padding:12px 0;font-family:${BODY};font-size:15px;line-height:21px;font-weight:600;color:${C.ink};text-align:right;vertical-align:top">${v}</td></tr>`
      );
    })
    .join('');
  return `<div style="margin-top:20px;border-top:1px solid ${C.line};border-bottom:1px solid ${C.line}">${table(tr)}</div>`;
}

const callout = (title, text) =>
  `<div style="margin-top:20px">${table(
    `<tr><td bgcolor="${C.warnTint}" style="background:${C.warnTint};border-radius:16px;padding:16px 18px">` +
      `<p style="margin:0;font-family:${BODY};font-size:15px;line-height:21px;font-weight:600;color:${C.warn}">${title}</p>` +
      `<p style="margin:4px 0 0;font-family:${BODY};font-size:14px;line-height:21px;color:${C.ink2}">${text}</p></td></tr>`,
  )}</div>`;

/** Outline button: a padded link inside a table cell, so it keeps its shape everywhere. */
const button = (label, href) =>
  `<div style="margin-top:16px">${table(
    `<tr><td align="center" bgcolor="#FFFFFF" style="border-radius:999px;background:#FFFFFF">` +
      `<a href="${escapeHtml(href)}" style="display:inline-block;font-family:${BODY};font-size:16px;line-height:20px;font-weight:600;color:${C.ink};text-decoration:none;white-space:nowrap;padding:12px 26px;border:2px solid ${C.ink};border-radius:999px">${label}</a></td></tr>`,
    '',
    'auto',
  )}</div>`;

/** Filled button (the one main action in the email). */
const solidButton = (label, href, bg = '#D81E47') =>
  `<div style="margin-top:20px">${table(
    `<tr><td align="center" bgcolor="${bg}" style="border-radius:999px;background:${bg}">` +
      `<a href="${escapeHtml(href)}" style="display:inline-block;font-family:${BODY};font-size:16px;line-height:20px;font-weight:600;color:#FFFFFF;text-decoration:none;white-space:nowrap;padding:14px 28px;border-radius:999px">${label}</a></td></tr>`,
    '',
    'auto',
  )}</div>`;

const dangerCallout = (title, text) =>
  `<div style="margin-top:20px">${table(
    `<tr><td bgcolor="${C.errTint}" style="background:${C.errTint};border-radius:16px;padding:16px 18px">` +
      `<p style="margin:0;font-family:${BODY};font-size:15px;line-height:21px;font-weight:600;color:${C.err}">${title}</p>` +
      `<p style="margin:4px 0 0;font-family:${BODY};font-size:14px;line-height:21px;color:${C.ink2}">${text}</p></td></tr>`,
  )}</div>`;

/** Sathi speaks: only on friendly emails, never on security or payment ones. */
const sathiNote = (text) =>
  `<div style="margin-top:24px">${table(
    `<tr><td width="52" style="vertical-align:top;width:52px"><img src="cid:${LOGO_CID}" width="52" height="52" alt="Sathi" style="display:block;width:52px;height:52px;border:0"></td>` +
      `<td style="vertical-align:top;padding-left:12px">${table(
        `<tr><td bgcolor="${C.goldTint}" style="background:${C.goldTint};border-radius:4px 18px 18px 18px;padding:12px 16px">` +
          `<p style="margin:0;font-family:${BODY};font-size:15px;line-height:22px;color:${C.ink}">${text}</p>` +
          `<p style="margin:6px 0 0;font-family:${BODY};font-size:12px;line-height:16px;font-weight:600;color:${C.goldText}">Sathi · your travel friend</p></td></tr>`,
      )}</td></tr>`,
  )}</div>`;

// ---------------------------------------------------------------- the frame

function layout({ subject, preheader, content, why }) {
  const header = table(
    `<tr><td width="36" style="width:36px"><img src="cid:${LOGO_CID}" width="36" height="36" alt="" style="display:block;width:36px;height:36px;border:0"></td>` +
      `<td style="padding-left:10px;font-family:${HEAD};font-size:18px;line-height:22px;font-weight:700;letter-spacing:-0.3px;color:${C.ink}">Yatri Sathi</td></tr>`,
    '',
    'auto',
  );
  const card =
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#FFFFFF" style="border-collapse:separate;background:#FFFFFF;border-radius:24px">` +
    `<tr><td class="px" style="padding:36px 40px">${content}</td></tr></table>`;
  const footer =
    `<tr><td style="padding:24px 8px 8px;font-family:${BODY};font-size:13px;line-height:20px;color:${C.slate}">` +
    `<p style="margin:0"><span lang="ne" style="font-family:${NEPALI};font-size:14px;font-weight:600;color:${C.ink}">शुभ यात्रा</span>&nbsp;&nbsp;·&nbsp;&nbsp;Have a good trip</p>` +
    `<p style="margin:8px 0 0">${why}</p><p style="margin:8px 0 0">Yatri Sathi · Kathmandu, Nepal</p></td></tr>`;
  // Invisible filler after the preheader stops clients pulling body text into the inbox preview.
  const filler = '&#847;&zwnj;&nbsp;'.repeat(60);
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
<link href="${FONTS}" rel="stylesheet">
<style>
  body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; }
  a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
  @media (max-width: 620px) {
    .px { padding: 28px 24px !important; }
    .h1 { font-size: 26px !important; line-height: 30px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.mist};word-spacing:normal">
<div role="article" aria-roledescription="email" aria-label="${escapeHtml(subject)}" lang="en">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${escapeHtml(preheader)}${filler}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${C.mist}" style="background:${C.mist}"><tr><td align="center" style="padding:32px 12px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;border-collapse:separate">
<tr><td style="padding:0 4px 16px">${header}</td></tr>
<tr><td>${card}</td></tr>
${footer}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</div>
</body>
</html>`;
}

// publicName: the same file under /email-assets, for senders that can't show cid: images.
const logoAttachment = () => ({
  filename: 'sathi.png',
  path: LOGO_PATH,
  cid: LOGO_CID,
  publicName: 'sathi-logo.png',
});

// ---------------------------------------------------------------- helpers for the details

/** "Chrome on Windows" from a User-Agent header; undefined when it can't tell. */
export function describeDevice(userAgent = '') {
  const ua = String(userAgent);
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : null;
  const os = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad/.test(ua)
      ? 'iPhone or iPad'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X/.test(ua)
          ? 'a Mac'
          : /Linux/.test(ua)
            ? 'Linux'
            : null;
  if (browser && os) return `${browser} on ${os}`;
  return browser ?? os ?? undefined;
}

/** "Thu 10 Dec · 9:41 pm", in Nepal time. */
export function formatNepalTime(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kathmandu',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.weekday} ${parts.day} ${parts.month} · ${parts.hour}:${parts.minute} ${parts.dayPeriod.toLowerCase()}`;
}

// ---------------------------------------------------------------- the two emails

/** Sign-up: welcome the person and confirm their email with a 6-digit code. */
export function signupCodeEmail({ name, code, minutes }) {
  const first = String(name).trim().split(/\s+/)[0] || 'there';
  const subject = `${code} is your Yatri Sathi code`;
  const preheader = 'Confirm your email to finish creating your account.';
  const content =
    eyebrow('Welcome') +
    heading(`Namaste, ${escapeHtml(first)}`) +
    para('Enter this code to confirm your email and finish creating your account.') +
    codeBox(code) +
    small(`It works for ${minutes} minutes and only once.`) +
    sathiNote('I’m Sathi. I’ll walk with you from your first message to the last cup of tea.') +
    small('Didn’t sign up? Ignore this email. No account is made without the code.', 24);
  const text = [
    `Namaste ${first},`,
    '',
    'Enter this code to confirm your email and finish creating your Yatri Sathi account.',
    '',
    `Your code: ${code}`,
    '',
    `It works for ${minutes} minutes and only once.`,
    'Didn’t sign up? Ignore this email. No account is made without the code.',
    '',
    'शुभ यात्रा · Have a good trip',
    'Yatri Sathi · Kathmandu, Nepal',
  ].join('\n');
  return {
    subject,
    text,
    html: layout({
      subject,
      preheader,
      content,
      why: 'You’re getting this because someone used this address to sign up for Yatri Sathi.',
    }),
    attachments: [logoAttachment()],
  };
}

const QUIET_INTRO = {
  login: ['Sign-in code', 'Enter it on the sign-in page.'],
  setup: ['Two-step sign-in', 'Enter it to turn on two-step sign-in.'],
};

/**
 * Sign-in (and two-step setup) code. A security email, so Sathi stays quiet: logo only.
 * securityUrl: where the person can review their security settings.
 */
export function signInCodeEmail({
  code,
  minutes,
  purpose = 'login',
  requestedAt = new Date(),
  device,
  securityUrl,
}) {
  const [label, action] = QUIET_INTRO[purpose] ?? QUIET_INTRO.login;
  const subject = `${code} is your Yatri Sathi code`;
  const preheader = `It works for ${minutes} minutes, once.`;
  const when = formatNepalTime(requestedAt);
  const rows = [['Requested', when]];
  if (device) rows.push(['Browser', escapeHtml(device)]);
  const content =
    eyebrow(label) +
    heading('Here’s your code') +
    codeBox(code) +
    para(`${action} It works for ${minutes} minutes and only once.`, 16) +
    facts(rows) +
    callout(
      'Wasn’t you?',
      'Don’t share this code with anyone, even us. Without it nobody can get in, but someone may know your password, so change it soon.',
    ) +
    (securityUrl ? button('Check my security settings', securityUrl) : '');
  const text = [
    `${label}`,
    '',
    `Your code: ${code}`,
    '',
    `${action} It works for ${minutes} minutes and only once.`,
    `Requested: ${when}${device ? ` · ${device}` : ''}`,
    '',
    'Wasn’t you? Don’t share this code with anyone, even us. Without it nobody can get in, but someone may know your password, so change it soon.',
    securityUrl ? `Security settings: ${securityUrl}` : '',
    '',
    'Yatri Sathi · Kathmandu, Nepal',
  ]
    .filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    .join('\n');
  return {
    subject,
    text,
    html: layout({
      subject,
      preheader,
      content,
      why: 'We send security emails even if you’ve turned other emails off.',
    }),
    attachments: [logoAttachment()],
  };
}

// ---------------------------------------------------------------- password reset

/** The reset link. A security email, so Sathi stays quiet. */
export function resetEmail({ url, minutes }) {
  const subject = 'Reset your Yatri Sathi password';
  const preheader = `The link works for ${minutes} minutes.`;
  const content =
    eyebrow('Password') +
    heading('Choose a new password') +
    para(`Use the button below. The link works for ${minutes} minutes.`) +
    solidButton('Choose a new password', url) +
    small('Didn’t ask for this? Ignore this email. Your password stays the same.', 24);
  const text = [
    'Choose a new password',
    '',
    `Open this link to choose a new password. It works for ${minutes} minutes and only once:`,
    url,
    '',
    'Didn’t ask for this? Ignore this email. Your password stays the same.',
    '',
    'Yatri Sathi · Kathmandu, Nepal',
  ].join('\n');
  return {
    subject,
    text,
    html: layout({
      subject,
      preheader,
      content,
      why: 'We send security emails even if you’ve turned other emails off.',
    }),
    attachments: [logoAttachment()],
  };
}

/** Sent after a reset, so the owner notices if it wasn't them. */
export function passwordChangedEmail({ changedAt = new Date(), device, resetUrl }) {
  const subject = 'Your password was changed';
  const preheader = 'We signed you out on every other device.';
  const when = formatNepalTime(changedAt);
  const rows = [['When', when]];
  if (device) rows.push(['Browser', escapeHtml(device)]);
  const content =
    eyebrow('Security') +
    heading('Your password was changed') +
    facts(rows) +
    para('We signed you out on every other device.', 16) +
    dangerCallout(
      'Wasn’t you?',
      'Choose a new password straight away. The reset link goes only to this email address.',
    ) +
    solidButton('Reset my password', resetUrl, C.ink);
  const text = [
    'Your password was changed',
    '',
    `When: ${when}`,
    device ? `Browser: ${device}` : '',
    '',
    'We signed you out on every other device.',
    '',
    'Wasn’t you? Choose a new password straight away. The reset link goes only to this email address.',
    resetUrl,
    '',
    'Yatri Sathi · Kathmandu, Nepal',
  ]
    .filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    .join('\n');
  return {
    subject,
    text,
    html: layout({
      subject,
      preheader,
      content,
      why: 'We send security emails even if you’ve turned other emails off.',
    }),
    attachments: [logoAttachment()],
  };
}
