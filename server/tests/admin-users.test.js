import request from 'supertest';
import { createApp } from '../src/app.js';
import { Listing, User } from '../src/models/index.js';
import { cookieOf, makeUser } from './helpers.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();
let admin;
let adminCookie;
beforeEach(async () => {
  admin = await makeUser('admin', { name: 'Anil Shrestha', email: 'anil@example.com' });
  adminCookie = cookieOf(admin);
});

const search = (query = '', cookie = adminCookie) =>
  request(app).get(`/api/admin/users${query}`).set('Cookie', cookie);
const suspend = (id, suspended = true, cookie = adminCookie) =>
  request(app).patch(`/api/admin/users/${id}/suspension`).set('Cookie', cookie).send({ suspended });
const names = (res) => res.body.items.map((u) => u.name).sort();

describe('GET /api/admin/users (US-027)', () => {
  beforeEach(async () => {
    await makeUser('traveller', { name: 'Emma Clarke', email: 'emma@example.com' });
    await makeUser('host', { name: 'Sita Gurung', email: 'sita.g@example.com' });
    await makeUser('guide', { name: 'Pemba Gurung', email: 'pemba@example.com' });
  });

  it('finds people by part of a name or email, ignoring case', async () => {
    expect(names(await search('?q=gurung'))).toEqual(['Pemba Gurung', 'Sita Gurung']);
    expect(names(await search('?q=EMMA@'))).toEqual(['Emma Clarke']);
    expect(names(await search('?q=nobody'))).toEqual([]);
  });

  it('filters by role, together with a search', async () => {
    expect(names(await search('?role=guide'))).toEqual(['Pemba Gurung']);
    expect(names(await search('?role=host&q=gurung'))).toEqual(['Sita Gurung']);
  });

  it('treats special characters as plain text', async () => {
    expect(names(await search(`?q=${encodeURIComponent('.*')}`))).toEqual([]);
    expect((await search(`?q=${encodeURIComponent('(((')}`)).status).toBe(200);
    expect(names(await search('?q=sita.g'))).toEqual(['Sita Gurung']);
  });

  it('comes in pages of 20 with counts for every filter', async () => {
    for (let i = 0; i < 20; i += 1) await makeUser('traveller', { name: `Person ${i}` });
    const first = await search();
    expect(first.body).toMatchObject({ total: 24, pages: 2, page: 1 });
    expect(first.body.items).toHaveLength(20);
    const second = await search('?page=2');
    expect(second.body.items).toHaveLength(4);
    const ids = [...first.body.items, ...second.body.items].map((u) => u.id);
    expect(new Set(ids).size).toBe(24);
    expect(first.body.counts).toEqual({
      all: 24,
      traveller: 21,
      host: 1,
      guide: 1,
      admin: 1,
      suspended: 0,
    });
  });

  it('never returns password hashes, secrets or document keys', async () => {
    await makeUser('host', { verification: { status: 'pending', idDocKey: 'iddocs/x/f.jpg' } });
    expect((await search()).text).not.toMatch(/passwordHash|totp|backupCodes|iddocs/);
  });

  it.each(['role=boss', 'suspended=maybe', 'page=0', 'role=host&role=guide', 'q[$ne]=x&q=a&q=b'])(
    'refuses ?%s',
    async (query) => {
      expect((await search(`?${query}`)).status).toBe(400);
    },
  );
});

describe('PATCH /api/admin/users/:id/suspension (US-027)', () => {
  const login = (user) =>
    request(app).post('/api/auth/login').send({ email: user.email, password: 'correct-horse-1' });

  it('signs the person out, refuses their sign-in, and lets them back once reactivated', async () => {
    const emma = await makeUser('traveller', { name: 'Emma Clarke' });
    const oldCookie = cookieOf(emma);
    const me = () => request(app).get('/api/auth/me').set('Cookie', oldCookie);
    expect((await me()).status).toBe(200);

    const res = await suspend(emma.id);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ isSuspended: true, suspendedAt: expect.any(String) });
    expect(String((await User.findById(emma.id)).suspendedBy)).toBe(admin.id);
    expect((await me()).status).toBeGreaterThanOrEqual(401);
    const refused = await login(emma);
    expect(refused.status).toBe(403);
    expect(refused.body.error).toMatch(/suspended/);
    expect(names(await search('?suspended=true'))).toEqual(['Emma Clarke']);

    const back = await suspend(emma.id, false);
    expect(back.body.user).toMatchObject({ isSuspended: false, suspendedAt: null });
    expect((await login(emma)).status).toBe(200);
    expect((await me()).status).toBe(401); // the old session does not come back
  });

  it('hides a host’s profile and listings, then restores only what was live', async () => {
    const host = await makeUser('host');
    const listing = (status) => ({
      owner: host._id,
      type: 'experience',
      title: `${status} one`,
      description: 'Cook',
      category: 'Food',
      location: { area: 'Lakeside', city: 'Pokhara', point: { coordinates: [83.9, 28.2] } },
      capacity: 4,
      status,
    });
    await Listing.create([listing('live'), listing('hidden')]);
    const profile = () => request(app).get(`/api/hosts/${host.id}`);

    await suspend(host.id);
    expect((await profile()).status).toBe(404);
    expect(await Listing.countDocuments({ ownerSuspended: true })).toBe(2);

    await suspend(host.id, false);
    const res = await profile();
    expect(res.body.host.listings.map((l) => l.title)).toEqual(['live one']);
  });

  it('can be repeated without changing when the person was suspended', async () => {
    const emma = await makeUser('traveller');
    const first = await suspend(emma.id);
    const again = await suspend(emma.id);
    expect(again.status).toBe(200);
    expect(again.body.user.suspendedAt).toBe(first.body.user.suspendedAt);
  });

  it('blocks suspending yourself or another admin', async () => {
    const other = await makeUser('admin');
    const own = await suspend(admin.id);
    expect(own.status).toBe(403);
    expect(own.body.error).toBe('You can’t suspend your own account');
    expect((await suspend(other.id)).status).toBe(403);
    expect(await User.countDocuments({ isSuspended: true })).toBe(0);
  });

  it('needs true or false, and a person who exists', async () => {
    const emma = await makeUser('traveller');
    for (const bad of ['true', 1, null, undefined]) {
      expect((await suspend(emma.id, bad === undefined ? {} : bad)).status).toBe(400);
    }
    expect((await suspend('nope')).status).toBe(404);
    expect((await suspend('64b000000000000000000000')).status).toBe(404);
  });

  it.each(['traveller', 'host', 'guide'])('a %s gets 403 for both', async (role) => {
    const cookie = cookieOf(await makeUser(role));
    const emma = await makeUser('traveller');
    expect((await search('', cookie)).status).toBe(403);
    expect((await suspend(emma.id, true, cookie)).status).toBe(403);
  });
});
