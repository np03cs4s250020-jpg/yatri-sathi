import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Dispute, Listing, Report } from '../src/models/index.js';
import { cookieOf, makeUser } from './helpers.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();
const id = () => new mongoose.Types.ObjectId();
const summary = async () =>
  request(app)
    .get('/api/admin/summary')
    .set('Cookie', cookieOf(await makeUser('admin')));

describe('GET /api/admin/summary (US-026)', () => {
  it('counts what is waiting in each queue and leaves out what is done', async () => {
    const daysAgo = (n) => new Date(Date.now() - n * 86_400_000);
    const sent = (status, days) => ({ verification: { status, submittedAt: daysAgo(days) } });
    await makeUser('host', sent('pending', 3));
    await makeUser('guide', sent('pending', 1));
    await makeUser('host', sent('approved', 9));

    const listing = (status) => ({
      owner: id(),
      type: 'experience',
      title: 'Cooking',
      description: 'Cook',
      category: 'Food',
      location: { area: 'Lakeside', city: 'Pokhara', point: { coordinates: [83.9, 28.2] } },
      capacity: 4,
      status,
    });
    await Listing.create([listing('pending'), listing('live'), listing('draft')]);
    const dispute = (status) => ({ booking: id(), openedBy: id(), claim: 'Late', status });
    await Dispute.create([dispute('open'), dispute('open'), dispute('resolved')]);
    const report = (status) => ({
      reporter: id(),
      targetType: 'Listing',
      target: id(),
      reason: 'Spam',
      status,
    });
    await Report.create([report('open'), report('dismissed')]);

    const res = await summary();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      users: { traveller: 0, host: 2, guide: 1, admin: 1 },
      pendingVerification: 2,
      overdueVerification: 1,
      pendingListings: 1,
      openDisputes: 2,
      openReports: 1,
    });
  });

  it('is all zeros when nothing is waiting', async () => {
    const res = await summary();
    expect(res.body).toMatchObject({
      pendingVerification: 0,
      overdueVerification: 0,
      pendingListings: 0,
      openDisputes: 0,
      openReports: 0,
    });
  });
});
