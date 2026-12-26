import request from 'supertest';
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
