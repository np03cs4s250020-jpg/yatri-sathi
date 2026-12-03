import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { clearAuthCookie, setAuthCookie } from '../services/token.service.js';

export function publicUser(user) {
  const { _id, name, email, role, country, avatarUrl, languages, bio, verification, createdAt } =
    user.toJSON();
  return {
    id: String(_id),
    name,
    email,
    role,
    country,
    avatarUrl,
    languages,
    bio,
    verificationStatus: verification?.status ?? 'none',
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
    setAuthCookie(res, user);
    return res.status(201).json({ user: publicUser(user) });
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
  res.set('Cache-Control', 'no-store');
  res.status(204).end();
}
