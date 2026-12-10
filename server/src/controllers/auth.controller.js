import bcrypt from 'bcrypt';
import User from '../models/User.js';
import {
  clearAuthCookie,
  clearChallengeCookie,
  isTrustedDevice,
  setAuthCookie,
  setChallengeCookie,
} from '../services/token.service.js';
import { challengeInfo, needsSecondStep, startChallenge } from '../services/twoStep.service.js';

export function publicUser(user) {
  const {
    _id,
    name,
    email,
    role,
    country,
    avatarUrl,
    languages,
    bio,
    area,
    experienceYears,
    regions,
    verification,
    createdAt,
  } = user.toJSON();
  return {
    id: String(_id),
    name,
    email,
    role,
    country,
    avatarUrl,
    languages,
    bio,
    area,
    experienceYears,
    regions,
    verificationStatus: verification?.status ?? 'none',
    emailVerified: Boolean(user.emailVerified),
    twoStep: {
      enabled: Boolean(user.twoStep?.enabled),
      method: user.twoStep?.enabled ? user.twoStep.method : null,
      required: user.twoStepRequired(),
    },
    createdAt,
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password, country, role = 'traveller' } = req.body;
    if (await User.exists({ email })) {
      return res.status(409).json({
        error: 'An account with this email already exists',
        fields: { email: 'An account with this email already exists' },
      });
    }
    const user = new User({ name, email, country, role });
    user.password = password;
    await user.save();
    // No session yet: the account is finished once the emailed code is entered.
    const challenge = await startChallenge(user, 'signup', { userAgent: req.get('user-agent') });
    setChallengeCookie(res, challenge);
    return res.status(201).json({ twoStep: challengeInfo(challenge, user) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    return next(err);
  }
}

const INVALID_LOGIN = 'Invalid email or password';
// Compared against when the email is unknown, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 4);

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash');
    const ok = user
      ? await user.checkPassword(password)
      : await bcrypt.compare(password, DUMMY_HASH);
    if (!user || !ok) {
      return res.status(401).json({ error: INVALID_LOGIN });
    }
    if (user.isSuspended) {
      return res
        .status(403)
        .json({ error: 'Your account has been suspended. Please contact support.' });
    }
    if (needsSecondStep(user) && !(user.emailVerified && isTrustedDevice(req, user))) {
      // Password is right; the session cookie is only set after the second step.
      const challenge = await startChallenge(user, 'login', { userAgent: req.get('user-agent') });
      setChallengeCookie(res, challenge);
      return res.json({ twoStep: challengeInfo(challenge, user) });
    }
    clearChallengeCookie(res);
    setAuthCookie(res, user);
    return res.json({ user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
}

export function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

export function logout(req, res) {
  clearAuthCookie(res);
  clearChallengeCookie(res);
  res.set('Cache-Control', 'no-store');
  res.status(204).end();
}
