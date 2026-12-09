import { base32Decode, base32Encode, codeAt, verifyTotp } from '../src/services/totp.service.js';
import { decrypt, encrypt } from '../src/services/secrets.service.js';

// RFC 6238 appendix B: ASCII secret "12345678901234567890", SHA-1.
const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890'));

describe('TOTP (RFC 6238)', () => {
  it('base32 round-trips', () => {
    expect(RFC_SECRET).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(base32Decode(RFC_SECRET).toString()).toBe('12345678901234567890');
  });

  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1234567890, '005924'],
  ])('matches the RFC test vector at T=%i', (seconds, code) => {
    expect(codeAt(RFC_SECRET, Math.floor(seconds / 30))).toBe(code);
  });

  it('accepts one step of clock drift either way, and refuses replays', () => {
    const now = 1_700_000_000_000;
    const step = Math.floor(now / 30000);
    expect(verifyTotp(RFC_SECRET, codeAt(RFC_SECRET, step - 1), { now })).toBe(step - 1);
    expect(verifyTotp(RFC_SECRET, codeAt(RFC_SECRET, step + 1), { now })).toBe(step + 1);
    expect(verifyTotp(RFC_SECRET, codeAt(RFC_SECRET, step + 2), { now })).toBeNull();
    expect(verifyTotp(RFC_SECRET, codeAt(RFC_SECRET, step), { now, lastStep: step })).toBeNull();
    expect(verifyTotp(RFC_SECRET, 'abcdef', { now })).toBeNull();
  });

  it('encrypts the app secret so the database never holds it in plain text', () => {
    const stored = encrypt(RFC_SECRET);
    expect(stored).not.toContain(RFC_SECRET);
    expect(decrypt(stored)).toBe(RFC_SECRET);
  });
});
