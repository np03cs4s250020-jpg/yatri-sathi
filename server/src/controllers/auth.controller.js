import User from '../models/User.js';
import { setAuthCookie } from '../services/token.service.js';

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
