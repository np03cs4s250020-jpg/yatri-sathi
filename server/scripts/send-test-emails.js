// Sends the sign-up and sign-in code emails to a real inbox, to check how they look.
// Usage: npm run email:test -- someone@example.com   (defaults to the SMTP_USER address)
import 'dotenv/config';
import { sendCodeEmail } from '../src/services/email.service.js';

const to = process.argv[2] || process.env.SMTP_USER;
if (!process.env.SMTP_HOST) {
  console.error('SMTP_HOST is not set in .env, so nothing can be sent.');
  process.exit(1);
}
if (!to) {
  console.error('Give an address: npm run email:test -- someone@example.com');
  process.exit(1);
}

const code = () => String(Math.floor(100000 + Math.random() * 900000));
const chrome =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

try {
  await sendCodeEmail({ to, name: 'Emma Clarke', code: code(), purpose: 'signup', minutes: 10 });
  console.log('Sent: sign-up code email');
  await sendCodeEmail({
    to,
    name: 'Emma Clarke',
    code: code(),
    purpose: 'login',
    minutes: 10,
    role: 'traveller',
    userAgent: chrome,
  });
  console.log('Sent: sign-in code email');
} catch (err) {
  console.error(`Sending failed: ${err.message}`);
  process.exit(1);
}
