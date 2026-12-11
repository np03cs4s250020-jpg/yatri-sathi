import request from 'supertest';
import { createApp } from '../src/app.js';
import { BREVO_URL, parseAddress, sendWithBrevo } from '../src/services/email.service.js';
import { signupCodeEmail } from '../src/services/emailTemplates.js';

function fakeFetch(response = { ok: true, status: 201, json: async () => ({ messageId: 'm1' }) }) {
  const calls = [];
  const fn = async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    return response;
  };
  fn.calls = calls;
  return fn;
}

describe('Brevo email driver', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('sends through the Brevo API with the key, sender and both versions', async () => {
    const fetchFn = fakeFetch();
    await sendWithBrevo(
      {
        from: 'Yatri Sathi <yatrisathi.app@gmail.com>',
        to: 'emma@example.com',
        subject: 'Your code',
        text: 'Code 123456',
        html: '<p>Code 123456</p>',
      },
      { apiKey: 'key-1', fetchFn },
    );
    const [call] = fetchFn.calls;
    expect(call.url).toBe(BREVO_URL);
    expect(call.options.method).toBe('POST');
    expect(call.options.headers['api-key']).toBe('key-1');
    expect(call.body).toEqual({
      sender: { name: 'Yatri Sathi', email: 'yatrisathi.app@gmail.com' },
      to: [{ email: 'emma@example.com' }],
      subject: 'Your code',
      textContent: 'Code 123456',
      htmlContent: '<p>Code 123456</p>',
    });
  });

  it('links the logo from the site instead of attaching it', async () => {
    process.env.CLIENT_URL = 'https://ys.example.com/';
    const mail = signupCodeEmail({ name: 'Emma', code: '123456', minutes: 10 });
    expect(mail.html).toContain('cid:');
    const fetchFn = fakeFetch();
    await sendWithBrevo({ from: 'a@b.c', to: 'e@x.com', ...mail }, { apiKey: 'k', fetchFn });
    const { htmlContent } = fetchFn.calls[0].body;
    expect(htmlContent).not.toContain('cid:');
    expect(htmlContent).toContain('https://ys.example.com/email-assets/sathi-logo.png');
    expect(fetchFn.calls[0].body.attachment).toBeUndefined();
  });

  it('uses EMAIL_ASSET_URL for the logo when set', async () => {
    process.env.CLIENT_URL = 'http://localhost:5173';
    process.env.EMAIL_ASSET_URL = 'https://live.example.com';
    const mail = signupCodeEmail({ name: 'Emma', code: '123456', minutes: 10 });
    const fetchFn = fakeFetch();
    await sendWithBrevo({ from: 'a@b.c', to: 'e@x.com', ...mail }, { apiKey: 'k', fetchFn });
    expect(fetchFn.calls[0].body.htmlContent).toContain(
      'https://live.example.com/email-assets/sathi-logo.png',
    );
  });

  it('reports Brevo errors with their message', async () => {
    const fetchFn = fakeFetch({
      ok: false,
      status: 400,
      json: async () => ({ message: 'Sender is not valid' }),
    });
    await expect(
      sendWithBrevo(
        { from: 'a@b.c', to: 'e@x.com', subject: 's', text: 't' },
        { apiKey: 'k', fetchFn },
      ),
    ).rejects.toThrow('Brevo refused the email (400: Sender is not valid)');
  });

  it('needs an API key', async () => {
    await expect(
      sendWithBrevo({ from: 'a@b.c', to: 'e@x.com', subject: 's', text: 't' }, { apiKey: '' }),
    ).rejects.toThrow(/BREVO_API_KEY/);
  });

  it('reads sender addresses with and without a name', () => {
    expect(parseAddress('Yatri Sathi <a@b.c>')).toEqual({ name: 'Yatri Sathi', email: 'a@b.c' });
    expect(parseAddress('a@b.c')).toEqual({ email: 'a@b.c' });
  });

  it('serves the email logo publicly', async () => {
    const res = await request(createApp({ clientDist: null })).get('/email-assets/sathi-logo.png');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
  });
});
