import request from 'supertest';
import { User } from '../src/models/index.js';
import { createApp } from '../src/app.js';
import { setPrivateStorage } from '../src/services/privateStorage.service.js';
import { cookieOf, makeUser } from './helpers.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(async () => {
  setPrivateStorage(undefined);
  await stopTestDB();
});

const app = createApp();
const QUEUE = '/api/admin/verifications';

let admin;
let signed;
beforeEach(async () => {
  admin = cookieOf(await makeUser('admin', { name: 'Anil Shrestha' }));
  signed = [];
  setPrivateStorage({
    async signedUrl(key, options) {
      signed.push({ key, ...options });
      return `https://private.example.com/${key}?signed`;
    },
  });
});

const get = (url, cookie = admin) => request(app).get(url).set('Cookie', cookie);

const pendingHost = (name, submittedAt, over = {}) =>
  makeUser('host', {
    name,
    area: 'Bhaktapur',
    verification: { status: 'pending', submittedAt, idDocKey: 'iddocs/a/front.jpg', ...over },
  });

const pendingGuide = (over = {}) =>
  makeUser('guide', {
    name: 'Dawa Sherpa',
    verification: {
      status: 'pending',
      submittedAt: new Date('2026-12-20T08:00:00Z'),
      idDocKey: 'iddocs/d/front.jpg',
      idDocBackKey: 'iddocs/d/back.pdf',
      licenceDocKey: 'licences/d/licence.jpg',
      licenceNo: 'TG-04417',
      licenceExpiry: new Date('2032-03-31T00:00:00Z'),
      ...over,
    },
  });

describe('GET /api/admin/verifications (US-022)', () => {
  it('lists waiting requests oldest first with name, role and date', async () => {
    await pendingHost('Second', new Date('2026-12-18T08:00:00Z'));
    await pendingGuide();
    await pendingHost('First', new Date('2026-12-15T08:00:00Z'));
    await makeUser('host', { name: 'Never sent' });
    await makeUser('host', { name: 'Done', verification: { status: 'approved' } });

    const res = await get(QUEUE);
    expect(res.status).toBe(200);
    expect(res.body.items.map((i) => i.name)).toEqual(['First', 'Second', 'Dawa Sherpa']);
    expect(res.body.items[0]).toMatchObject({
      role: 'host',
      area: 'Bhaktapur',
      submittedAt: '2026-12-15T08:00:00.000Z',
    });
    expect(res.body.counts).toEqual({ pending: 3, approved: 1, rejected: 0 });
    expect(res.text).not.toMatch(/iddocs|licences\//);
  });

  it('lists decided requests, newest decision first', async () => {
    const approved = (name, day) =>
      makeUser('host', {
        name,
        verification: { status: 'approved', reviewedAt: new Date(`2026-12-${day}T08:00:00Z`) },
      });
    await approved('Older', '10');
    await approved('Newer', '12');
    const res = await get(`${QUEUE}?status=approved`);
    expect(res.body.items.map((i) => i.name)).toEqual(['Newer', 'Older']);
  });

  it('comes in pages of 20 and stays inside the last page', async () => {
    for (let i = 0; i < 21; i += 1) {
      await pendingHost(`Host ${i}`, new Date(Date.UTC(2026, 10, 1 + i)));
    }
    const first = await get(QUEUE);
    expect(first.body).toMatchObject({ page: 1, pages: 2, total: 21 });
    expect(first.body.items).toHaveLength(20);
    const last = await get(`${QUEUE}?page=9`);
    expect(last.body.page).toBe(2);
    expect(last.body.items.map((i) => i.name)).toEqual(['Host 20']);
  });

  it.each(['status=none', 'status=pending&status=approved', 'page=0', 'page=x'])(
    'refuses ?%s',
    async (q) => {
      const res = await get(`${QUEUE}?${q}`);
      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    },
  );

  it('is empty when nothing is waiting', async () => {
    const res = await get(QUEUE);
    expect(res.body).toMatchObject({ items: [], total: 0, page: 1, pages: 1 });
  });
});

describe('GET /api/admin/verifications/:id', () => {
  it('shows the person, their licence and which documents exist, never the keys', async () => {
    const guide = await pendingGuide();
    const res = await get(`${QUEUE}/${guide.id}`);
    expect(res.status).toBe(200);
    expect(res.body.verification).toMatchObject({
      name: 'Dawa Sherpa',
      email: guide.email,
      status: 'pending',
      licence: { number: 'TG-04417', expiry: '2032-03-31' },
      documents: [
        { kind: 'front', type: 'image' },
        { kind: 'back', type: 'pdf' },
        { kind: 'licence', type: 'image' },
      ],
    });
    expect(res.text).not.toMatch(/iddocs|licences\/|passwordHash/);
  });

  it('gives 404 for a bad id, a traveller and someone who has sent nothing', async () => {
    const traveller = await makeUser('traveller');
    const newHost = await makeUser('host');
    for (const id of ['nope', '64b000000000000000000000', traveller.id, newHost.id]) {
      expect((await get(`${QUEUE}/${id}`)).status).toBe(404);
    }
  });
});

describe('GET /api/admin/verifications/:id/documents/:kind', () => {
  it('gives a signed link that lasts 5 minutes', async () => {
    const guide = await pendingGuide();
    const res = await get(`${QUEUE}/${guide.id}/documents/licence`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      url: 'https://private.example.com/licences/d/licence.jpg?signed',
      expiresInSeconds: 300,
    });
    expect(signed).toEqual([{ key: 'licences/d/licence.jpg', expiresIn: 300 }]);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('gives 404 for a document that was not sent or has another name', async () => {
    const host = await pendingHost('Ram', new Date());
    for (const kind of ['back', 'licence', 'idDocKey', 'constructor']) {
      expect((await get(`${QUEUE}/${host.id}/documents/${kind}`)).status).toBe(404);
    }
    expect(signed).toEqual([]);
  });
});

describe('PATCH /api/admin/verifications/:id (US-023)', () => {
  const decide = (id, body, cookie = admin) =>
    request(app).patch(`${QUEUE}/${id}`).set('Cookie', cookie).send(body);
  const mine = (user) => get('/api/verification/me', cookieOf(user));

  it('approves, records who decided and when, and tells the host', async () => {
    const host = await pendingHost('Ram', new Date('2026-12-18T08:00:00Z'));
    const before = Date.now();
    const res = await decide(host.id, {
      decision: 'approved',
      submittedAt: '2026-12-18T08:00:00.000Z',
    });
    expect(res.status).toBe(200);
    expect(res.body.verification).toMatchObject({
      status: 'approved',
      reviewedBy: 'Anil Shrestha',
      rejectionReason: null,
    });
    const { verification } = await User.findById(host.id);
    expect(String(verification.reviewedBy)).toBe(
      String((await User.findOne({ role: 'admin' }))._id),
    );
    expect(verification.reviewedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect((await mine(host)).body.verification.status).toBe('approved');
    expect((await get(QUEUE)).body.counts).toEqual({ pending: 0, approved: 1, rejected: 0 });
  });

  it('gives a guide their badge once the licence is approved', async () => {
    const guide = await pendingGuide();
    const badge = async () => (await request(app).get(`/api/hosts/${guide.id}`)).body.host.badge;
    expect(await badge()).toBeNull();
    await decide(guide.id, { decision: 'approved' });
    expect(await badge()).toEqual({ kind: 'guide', validUntil: '2032-03' });
  });

  it('rejects with a reason the guide can read and act on', async () => {
    const guide = await pendingGuide();
    const res = await decide(guide.id, {
      decision: 'rejected',
      reason: '  The licence photo is blurry.  ',
    });
    expect(res.status).toBe(200);
    expect((await mine(guide)).body.verification).toMatchObject({
      status: 'rejected',
      rejectionReason: 'The licence photo is blurry.',
    });
  });

  it.each([
    [{ decision: 'rejected' }, 'Say what needs to be fixed'],
    [{ decision: 'rejected', reason: '   ' }, 'Say what needs to be fixed'],
    [{ decision: 'rejected', reason: 'x'.repeat(501) }, /500 characters/],
    [{ decision: 'pending' }, 'Choose approve or reject'],
    [{}, expect.any(String)],
  ])('refuses %j and changes nothing', async (body, error) => {
    const host = await pendingHost('Ram', new Date());
    const res = await decide(host.id, body);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(error instanceof RegExp ? expect.stringMatching(error) : error);
    expect((await User.findById(host.id)).verification.status).toBe('pending');
  });

  it('decides each request once, even when two admins answer together', async () => {
    const host = await pendingHost('Ram', new Date());
    const both = await Promise.all([
      decide(host.id, { decision: 'approved' }),
      decide(host.id, { decision: 'rejected', reason: 'Not readable' }),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('does not decide on documents sent after the admin opened the request', async () => {
    const host = await pendingHost('Ram', new Date('2026-12-20T08:00:00Z'));
    const res = await decide(host.id, {
      decision: 'approved',
      submittedAt: '2026-12-18T08:00:00.000Z',
    });
    expect(res.status).toBe(409);
    expect((await User.findById(host.id)).verification.status).toBe('pending');
  });

  it('will not approve a licence that has expired since it was sent', async () => {
    const guide = await pendingGuide({ licenceExpiry: new Date('2026-01-31T00:00:00Z') });
    const res = await decide(guide.id, { decision: 'approved' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/licence has expired/);
    expect((await User.findById(guide.id)).verification.status).toBe('pending');
  });

  it('gives 404 when nothing was sent and 403 to anyone but an admin', async () => {
    const newHost = await makeUser('host');
    expect((await decide(newHost.id, { decision: 'approved' })).status).toBe(404);
    const host = await pendingHost('Ram', new Date());
    const own = await decide(host.id, { decision: 'approved' }, cookieOf(host));
    expect(own.status).toBe(403);
    expect((await User.findById(host.id)).verification.status).toBe('pending');
  });
});

describe('who can use the queue', () => {
  it.each(['traveller', 'host', 'guide'])('a %s gets 403 everywhere', async (role) => {
    const guide = await pendingGuide();
    const cookie = cookieOf(await makeUser(role));
    for (const url of [QUEUE, `${QUEUE}/${guide.id}`, `${QUEUE}/${guide.id}/documents/front`]) {
      expect((await get(url, cookie)).status).toBe(403);
    }
    expect(signed).toEqual([]);
  });

  it('needs a signed-in user', async () => {
    expect((await request(app).get(QUEUE)).status).toBe(401);
  });
});
