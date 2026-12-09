import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';
import { signUp, validTraveller } from './helpers.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const app = createApp();

describe('POST /api/auth/register with a role', () => {
  it.each(['host', 'guide'])(
    'creates a %s account with verification status "none"',
    async (role) => {
      const res = await signUp(app, { ...validTraveller, email: `${role}@example.com`, role });
      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe(role);
      expect(res.body.user.twoStep).toEqual({ enabled: false, method: null, required: true });
      expect(res.body.user.verificationStatus).toBe('none');
    },
  );

  it('defaults to traveller when no role is sent', async () => {
    const res = await signUp(app);
    expect(res.body.user.role).toBe('traveller');
    expect(res.body.user.twoStep.required).toBe(false);
  });

  it.each(['admin', 'ADMIN', 'superuser'])(
    'rejects role "%s" with 400 and creates no account',
    async (role) => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...validTraveller, role });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Choose traveller, host or guide');
      expect(await User.countDocuments()).toBe(0);
    },
  );
});
