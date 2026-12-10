import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { setAuthCookie } from '../src/services/token.service.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();

/** Creates a user and returns { user, cookie }. Hosts, guides and admins get two-step on. */
async function signedIn(role = 'traveller', extra = {}) {
  const user = new User({
    name: `${role} user`,
    email: `${role}-${Math.random().toString(36).slice(2)}@example.com`,
    country: 'Nepal',
    role,
    emailVerified: true,
    twoStep: role === 'traveller' ? {} : { enabled: true, method: 'email' },
    ...extra,
  });
  user.password = 'correct-horse-1';
  await user.save();
  let cookie;
  setAuthCookie({ cookie: (name, value) => (cookie = `${name}=${value}`) }, user);
  return { user, cookie };
}

describe('PATCH /api/users/me (US-014)', () => {
  it('needs a signed-in user', async () => {
    const res = await request(app).patch('/api/users/me').send({ bio: 'Hi' });
    expect(res.status).toBe(401);
  });

  it('saves name, country, languages and bio, and they show on /auth/me', async () => {
    const { cookie } = await signedIn();
    const res = await request(app)
      .patch('/api/users/me')
      .set('Cookie', cookie)
      .send({
        name: '  Emma Clarke ',
        country: 'United Kingdom',
        languages: ['English', ' French ', 'english'],
        bio: 'Teacher from Leeds. I love cooking.',
      });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      name: 'Emma Clarke',
      country: 'United Kingdom',
      languages: ['English', 'French'],
      bio: 'Teacher from Leeds. I love cooking.',
    });

    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(me.body.user.bio).toBe('Teacher from Leeds. I love cooking.');
    expect(me.body.user.languages).toEqual(['English', 'French']);
  });

  it('changes only the fields that are sent', async () => {
    const { user, cookie } = await signedIn('traveller', { bio: 'Old bio' });
    await request(app).patch('/api/users/me').set('Cookie', cookie).send({ country: 'Japan' });
    const saved = await User.findById(user._id);
    expect(saved.country).toBe('Japan');
    expect(saved.bio).toBe('Old bio');
    expect(saved.name).toBe('traveller user');
  });

  it('rejects a bio over 500 characters with a clear message', async () => {
    const { cookie } = await signedIn();
    const res = await request(app)
      .patch('/api/users/me')
      .set('Cookie', cookie)
      .send({ bio: 'a'.repeat(501) });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Keep your bio to 500 characters or fewer');
    expect(res.body.fields.bio).toBeDefined();
  });

  it.each([
    [{ name: '   ' }, 'name'],
    [{ country: '' }, 'country'],
    [{ languages: 'English' }, 'languages'],
    [{ languages: Array(11).fill('x') }, 'languages'],
    [{ languages: ['a'.repeat(41)] }, 'languages[0]'],
  ])('rejects %j', async (body, field) => {
    const { cookie } = await signedIn();
    const res = await request(app).patch('/api/users/me').set('Cookie', cookie).send(body);
    expect(res.status).toBe(400);
    expect(res.body.fields[field]).toBeDefined();
  });

  it('ignores role, email and verification in the body', async () => {
    const { user, cookie } = await signedIn();
    const res = await request(app)
      .patch('/api/users/me')
      .set('Cookie', cookie)
      .send({
        role: 'admin',
        email: 'new@example.com',
        verification: { status: 'approved' },
        bio: 'ok',
      });
    expect(res.status).toBe(200);
    const saved = await User.findById(user._id);
    expect(saved.role).toBe('traveller');
    expect(saved.email).toBe(user.email);
    expect(saved.verification.status).toBe('none');
  });

  it('never returns private fields', async () => {
    const { cookie } = await signedIn();
    const res = await request(app).patch('/api/users/me').set('Cookie', cookie).send({ bio: 'x' });
    expect(res.text).not.toMatch(/passwordHash|totpSecret|backupCodes|idDocKey/);
  });
});

describe('PATCH /api/users/:id', () => {
  it("returns 403 for another user's id", async () => {
    const { user: other } = await signedIn();
    const { cookie } = await signedIn();
    const res = await request(app)
      .patch(`/api/users/${other._id}`)
      .set('Cookie', cookie)
      .send({ bio: 'Hacked' });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('You can only edit your own profile');
    expect((await User.findById(other._id)).bio).toBeUndefined();
  });

  it('works for your own id', async () => {
    const { user, cookie } = await signedIn();
    const res = await request(app)
      .patch(`/api/users/${user._id}`)
      .set('Cookie', cookie)
      .send({ bio: 'Mine' });
    expect(res.status).toBe(200);
    expect(res.body.user.bio).toBe('Mine');
  });
});
