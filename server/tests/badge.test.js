import { badgeFor } from '../src/services/badge.service.js';

const person = (role, verification, over = {}) => ({ role, verification, ...over });
const licence = { licenceNo: 'TG-04417', licenceExpiry: new Date('2032-03-31T00:00:00Z') };

describe('verified badge (US-024)', () => {
  it('an approved host is verified', () => {
    expect(badgeFor(person('host', { status: 'approved' }))).toEqual({ kind: 'host' });
  });

  it('an approved guide shows the expiry month and nothing else about the licence', () => {
    expect(badgeFor(person('guide', { status: 'approved', ...licence }))).toEqual({
      kind: 'guide',
      validUntil: '2032-03',
    });
  });

  it.each(['none', 'pending', 'rejected'])('no badge while the status is %s', (status) => {
    expect(badgeFor(person('host', { status }))).toBeNull();
    expect(badgeFor(person('guide', { status, ...licence }))).toBeNull();
  });

  it('no badge for a suspended host, a traveller or an admin', () => {
    expect(badgeFor(person('host', { status: 'approved' }, { isSuspended: true }))).toBeNull();
    expect(badgeFor(person('traveller', { status: 'approved' }))).toBeNull();
    expect(badgeFor(person('admin', undefined))).toBeNull();
  });
});
