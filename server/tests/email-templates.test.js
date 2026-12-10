import fs from 'node:fs';
import {
  describeDevice,
  formatNepalTime,
  signInCodeEmail,
  signupCodeEmail,
} from '../src/services/emailTemplates.js';
import { outbox, sendCodeEmail } from '../src/services/email.service.js';

const CHROME_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

// Things Gmail strips or doesn't support; none may appear in an email.
const UNSAFE = [
  /display\s*:\s*(flex|grid)/i,
  /position\s*:/i,
  /float\s*:/i,
  /<svg/i,
  /<script/i,
  /background-image|url\(/i,
  /src="data:/i,
];

function expectEmailSafe(html) {
  for (const pattern of UNSAFE) expect(html).not.toMatch(pattern);
  for (const img of html.match(/<img[^>]*>/g) ?? []) {
    expect(img).toMatch(/alt="/);
    expect(img).toMatch(/width="\d+"/);
  }
  // Gmail cuts off messages over 102 KB.
  expect(Buffer.byteLength(html)).toBeLessThan(100 * 1024);
}

describe('sign-up code email', () => {
  const mail = signupCodeEmail({ name: 'Emma Clarke', code: '482913', minutes: 10 });

  it('puts the code in the subject, the HTML and the plain text', () => {
    expect(mail.subject).toBe('482913 is your Yatri Sathi code');
    expect(mail.html).toContain('482 913');
    expect(mail.text).toContain('Your code: 482913');
    expect(mail.text).toContain('10 minutes');
  });

  it('greets the person by first name and lets Sathi say hello', () => {
    expect(mail.html).toContain('Namaste, Emma');
    expect(mail.html).toContain('Sathi · your travel friend');
  });

  it('escapes the name', () => {
    const evil = signupCodeEmail({
      name: '<img src=x onerror=alert(1)>',
      code: '111111',
      minutes: 10,
    });
    expect(evil.html).not.toContain('<img src=x');
  });

  it('only uses markup that email clients support', () => {
    expectEmailSafe(mail.html);
  });

  it('sends the logo inline, so nothing has to be hosted', () => {
    expect(mail.html).toContain('src="cid:sathi-logo@yatrisathi"');
    expect(mail.attachments).toHaveLength(1);
    expect(mail.attachments[0].cid).toBe('sathi-logo@yatrisathi');
    expect(fs.existsSync(mail.attachments[0].path)).toBe(true);
  });
});

describe('sign-in code email', () => {
  const requestedAt = new Date('2026-12-10T15:56:00Z'); // 9:41 pm in Kathmandu
  const mail = signInCodeEmail({
    code: '482913',
    minutes: 10,
    requestedAt,
    device: 'Chrome on Windows',
    securityUrl: 'https://yatrisathi.example/account/security',
  });

  it('shows the code, when it was asked for and from which browser', () => {
    expect(mail.html).toContain('482 913');
    expect(mail.html).toContain('Thu 10 Dec · 9:41 pm');
    expect(mail.html).toContain('Chrome on Windows');
    expect(mail.text).toContain('Your code: 482913');
    expect(mail.text).toContain('Requested: Thu 10 Dec · 9:41 pm · Chrome on Windows');
  });

  it('keeps Sathi quiet and warns what to do if it wasn’t them', () => {
    expect(mail.html).not.toContain('Sathi · your travel friend');
    expect(mail.html).toContain('Wasn’t you?');
    expect(mail.html).toContain('href="https://yatrisathi.example/account/security"');
  });

  it('only uses markup that email clients support', () => {
    expectEmailSafe(mail.html);
  });

  it('leaves out the browser row when the browser is unknown', () => {
    const plain = signInCodeEmail({ code: '123456', minutes: 10 });
    expect(plain.html).not.toContain('>Browser<');
  });
});

describe('details', () => {
  it('names common browsers', () => {
    expect(describeDevice(CHROME_WINDOWS)).toBe('Chrome on Windows');
    expect(describeDevice('Mozilla/5.0 (Android 14) Gecko/124.0 Firefox/124.0')).toBe(
      'Firefox on Android',
    );
    expect(describeDevice('')).toBeUndefined();
  });

  it('formats times in Nepal time', () => {
    expect(formatNepalTime(new Date('2026-12-23T09:15:00Z'))).toBe('Wed 23 Dec · 3:00 pm');
  });
});

describe('sendCodeEmail', () => {
  beforeEach(() => outbox.splice(0));

  it('uses the welcome design at sign-up', async () => {
    await sendCodeEmail({
      to: 'a@example.com',
      name: 'Maya',
      code: '123456',
      purpose: 'signup',
      minutes: 10,
    });
    expect(outbox[0].html).toContain('Namaste, Maya');
    expect(outbox[0].attachments).toHaveLength(1);
  });

  it('uses the security design at sign-in, linking to the right settings page', async () => {
    await sendCodeEmail({
      to: 'h@example.com',
      name: 'Laxmi',
      code: '654321',
      purpose: 'login',
      minutes: 10,
      role: 'host',
      userAgent: CHROME_WINDOWS,
    });
    expect(outbox[0].html).toContain('Here’s your code');
    expect(outbox[0].html).toContain('/host/security"');
    expect(outbox[0].html).toContain('Chrome on Windows');
  });
});
