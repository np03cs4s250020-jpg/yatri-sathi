import { badgeFor } from '../src/services/badge.service.js';
import { canRenew, daysLeft, licenceState } from '../src/services/licence.service.js';

const person = (role, verification, over = {}) => ({ role, verification, ...over });
const until = new Date('2032-03-31T00:00:00Z');
const licence = { licenceNo: 'TG-04417', licenceExpiry: until, approvedLicenceExpiry: until };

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
    const sentOnly = { ...licence, approvedLicenceExpiry: undefined };
    expect(badgeFor(person('guide', { status, ...sentOnly }))).toBeNull();
  });

  it('no badge for a suspended host, a traveller or an admin', () => {
    expect(badgeFor(person('host', { status: 'approved' }, { isSuspended: true }))).toBeNull();
    expect(badgeFor(person('traveller', { status: 'approved' }))).toBeNull();
    expect(badgeFor(person('admin', undefined))).toBeNull();
  });
});

describe('licence expiry (US-028)', () => {
  const v = { status: 'approved', ...licence };
  const guide = person('guide', v);
  const at = (iso) => new Date(iso);

  it('keeps the badge through the last day in Nepal and drops it the next', () => {
    // Nepal is UTC+5:45, so 1 April starts there at 18:15 UTC on 31 March.
    expect(badgeFor(guide, at('2032-03-31T18:14:00Z'))).toEqual({
      kind: 'guide',
      validUntil: '2032-03',
    });
    expect(badgeFor(guide, at('2032-03-31T18:15:00Z'))).toBeNull();
  });

  it('keeps the badge while a renewal is reviewed or sent back, but not past the expiry', () => {
    for (const status of ['pending', 'rejected']) {
      const renewing = person('guide', { ...v, status, licenceExpiry: at('2037-03-31T00:00:00Z') });
      expect(badgeFor(renewing, at('2032-03-10T00:00:00Z'))).toMatchObject({
        validUntil: '2032-03',
      });
      expect(badgeFor(renewing, at('2032-04-02T00:00:00Z'))).toBeNull();
    }
  });

  it.each([
    ['2032-02-29T06:00:00Z', 31, 'valid', false],
    ['2032-03-01T06:00:00Z', 30, 'expiring', true],
    ['2032-03-31T06:00:00Z', 0, 'expiring', true],
    ['2032-04-01T06:00:00Z', -1, 'expired', true],
  ])('on %s there are %i days left: %s', (now, days, state, renew) => {
    expect(daysLeft(until, at(now))).toBe(days);
    expect(licenceState(v, at(now))).toBe(state);
    expect(canRenew(guide, at(now))).toBe(renew);
  });

  it('has no state before the first approval, and hosts have nothing to renew', () => {
    expect(licenceState({ status: 'pending', licenceExpiry: until })).toBeNull();
    expect(licenceState(undefined)).toBeNull();
    expect(canRenew(person('host', { status: 'approved' }))).toBe(false);
  });
});
