import mongoose from 'mongoose';
import { User, Listing, Slot, Review } from '../src/models/index.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const baseUser = {
  name: 'Asha Host',
  email: 'asha@example.com',
  passwordHash: 'hashed-value',
  role: 'host',
  verification: { status: 'pending', idDocKey: 'private/id.jpg', licenceDocKey: 'private/lic.pdf' },
};

describe('sensitive fields are never returned', () => {
  it('User hides passwordHash and document keys from queries and JSON', async () => {
    const created = await User.create(baseUser);
    const json = created.toJSON();
    expect(json.passwordHash).toBeUndefined();
    expect(json.verification.idDocKey).toBeUndefined();
    expect(json.verification.licenceDocKey).toBeUndefined();

    const found = await User.findById(created._id);
    expect(found.passwordHash).toBeUndefined();
    expect(found.verification.idDocKey).toBeUndefined();

    const withHash = await User.findById(created._id).select('+passwordHash');
    expect(withHash.passwordHash).toBe('hashed-value');
  });

  it('Listing hides private directions', async () => {
    const owner = await User.create(baseUser);
    const listing = await Listing.create({
      owner: owner._id,
      type: 'experience',
      title: 'Newari cooking class',
      description: 'Cook a Newari feast with a local family.',
      category: 'food',
      location: {
        area: 'Patan',
        city: 'Lalitpur',
        point: { type: 'Point', coordinates: [85.325, 27.673] },
        directions: 'Blue gate behind the temple, 2nd floor',
      },
      pricePerPerson: 2500,
      capacity: 6,
    });
    expect(listing.toJSON().location.directions).toBeUndefined();
    const found = await Listing.findById(listing._id);
    expect(found.location.directions).toBeUndefined();
  });
});

describe('validation rules', () => {
  it('rejects an unknown role', async () => {
    await expect(User.create({ ...baseUser, role: 'superuser' })).rejects.toThrow();
  });

  it('rejects a slot that ends before it starts', async () => {
    await expect(
      Slot.create({
        listing: new mongoose.Types.ObjectId(),
        start: new Date('2027-01-10T10:00:00Z'),
        end: new Date('2027-01-10T09:00:00Z'),
        capacity: 4,
      }),
    ).rejects.toThrow(/end must be after start/);
  });

  it('requires all four review ratings between 1 and 5', async () => {
    const ids = {
      booking: new mongoose.Types.ObjectId(),
      author: new mongoose.Types.ObjectId(),
      listing: new mongoose.Types.ObjectId(),
    };
    await expect(
      Review.create({ ...ids, ratings: { overall: 5, authenticity: 6, hospitality: 4, value: 4 } }),
    ).rejects.toThrow();
    await expect(Review.create({ ...ids, ratings: { overall: 5 } })).rejects.toThrow();
  });
});
