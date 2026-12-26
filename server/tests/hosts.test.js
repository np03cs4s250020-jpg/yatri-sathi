import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Listing, Review } from '../src/models/index.js';
import { makeUser } from './helpers.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();
const profile = (id) => request(app).get(`/api/hosts/${id}`);
const newId = () => new mongoose.Types.ObjectId();

const listing = (owner, over = {}) =>
  Listing.create({
    owner: owner._id,
    type: 'experience',
    title: 'Gurung home cooking',
    description: 'Cook with the family.',
    category: 'Food',
    location: {
      area: 'Lakeside',
      city: 'Pokhara',
      point: { type: 'Point', coordinates: [83.9591, 28.2096] },
      directions: 'Blue gate behind the temple',
    },
    photos: [{ url: 'https://img.example.com/a.webp', key: 'listings/a.webp', alt: 'Food' }],
    pricePerPerson: 2800,
    durationMins: 180,
    capacity: 4,
    status: 'live',
    ...over,
  });

const review = (l, overall, over = {}) =>
  Review.create({
    booking: newId(),
    author: newId(),
    listing: l._id,
    ratings: { overall, authenticity: 5, hospitality: 5, value: 5 },
    ...over,
  });

const guideFields = {
  name: 'Dawa Sherpa',
  bio: 'Slow walking, good food.',
  languages: ['Sherpa', 'English'],
  area: 'Kathmandu',
  experienceYears: 14,
  regions: ['Langtang'],
  avatarUrl: 'https://img.example.com/dawa.webp',
  avatarKey: 'avatars/dawa.webp',
  verification: {
    status: 'approved',
    idDocKey: 'iddocs/d/front.jpg',
    licenceDocKey: 'licences/d/licence.jpg',
    licenceNo: 'TG-04417',
    licenceExpiry: new Date('2032-03-31T00:00:00Z'),
    approvedLicenceExpiry: new Date('2032-03-31T00:00:00Z'),
  },
};

describe('GET /api/hosts/:id (US-025)', () => {
  it('shows name, photo, bio, languages and badge without signing in', async () => {
    const guide = await makeUser('guide', guideFields);
    const res = await profile(guide.id);
    expect(res.status).toBe(200);
    expect(res.body.host).toEqual({
      id: guide.id,
      name: 'Dawa Sherpa',
      role: 'guide',
      avatarUrl: 'https://img.example.com/dawa.webp',
      bio: 'Slow walking, good food.',
      languages: ['Sherpa', 'English'],
      area: 'Kathmandu',
      experienceYears: 14,
      regions: ['Langtang'],
      badge: { kind: 'guide', validUntil: '2032-03' },
      listings: [],
      reviews: { count: 0, average: null },
    });
  });

  it('never includes the email, licence number or any document or storage key', async () => {
    const guide = await makeUser('guide', guideFields);
    await listing(guide);
    const { text } = await profile(guide.id);
    expect(text).not.toContain(guide.email);
    expect(text).not.toMatch(/TG-04417|iddocs|licences\/|avatars\/|listings\/a|twoStep|password/i);
  });

  it('lists live listings only, with the area but not the pin or directions', async () => {
    const host = await makeUser('host', { verification: { status: 'approved' } });
    await listing(host);
    for (const status of ['draft', 'pending', 'hidden']) await listing(host, { status });
    await listing(await makeUser('host'), { title: 'Someone else’s' });

    const res = await profile(host.id);
    expect(res.body.host.badge).toEqual({ kind: 'host' });
    expect(res.body.host.listings).toHaveLength(1);
    expect(res.body.host.listings[0]).toMatchObject({
      title: 'Gurung home cooking',
      area: 'Lakeside',
      city: 'Pokhara',
      price: 2800,
      photo: { url: 'https://img.example.com/a.webp', alt: 'Food' },
    });
    expect(res.text).not.toMatch(/83\.95|28\.20|Blue gate|coordinates/);
  });

  it('gives a trek its price per day', async () => {
    const guide = await makeUser('guide', guideFields);
    await listing(guide, {
      type: 'trek',
      pricePerPerson: undefined,
      pricePerDay: 9500,
      durationDays: 7,
    });
    const res = await profile(guide.id);
    expect(res.body.host.listings[0]).toMatchObject({ type: 'trek', price: 9500, durationDays: 7 });
  });

  it('averages the reviews of all listings, leaving hidden ones out', async () => {
    const host = await makeUser('host');
    const [a, b] = [await listing(host), await listing(host, { status: 'hidden' })];
    await review(a, 5);
    await review(a, 4);
    await review(b, 5);
    await review(a, 1, { hidden: true });
    const res = await profile(host.id);
    expect(res.body.host.reviews).toEqual({ count: 3, average: 4.7 });
  });

  it('drops a guide’s badge once the licence has expired (US-028)', async () => {
    const expired = new Date('2026-01-31T00:00:00Z');
    const guide = await makeUser('guide', {
      verification: { status: 'approved', licenceExpiry: expired, approvedLicenceExpiry: expired },
    });
    expect((await profile(guide.id)).body.host.badge).toBeNull();
  });

  it.each(['none', 'pending', 'rejected'])('has no badge while %s', async (status) => {
    const host = await makeUser('host', { verification: { status } });
    const res = await profile(host.id);
    expect(res.status).toBe(200);
    expect(res.body.host.badge).toBeNull();
  });

  it('gives 404 for an unknown or malformed id and anyone who is not a public host', async () => {
    const others = [
      await makeUser('traveller'),
      await makeUser('admin'),
      await makeUser('host', { isSuspended: true }),
      await makeUser('host', { emailVerified: false }),
    ];
    for (const id of ['nope', String(newId()), ...others.map((u) => u.id)]) {
      const res = await profile(id);
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('We could not find this host');
    }
  });
});
