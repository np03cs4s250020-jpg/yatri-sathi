import mongoose from 'mongoose';

export const CHALLENGE_PURPOSES = ['signup', 'login', 'setup'];
export const CHALLENGE_TTL_MINUTES = 30;

/**
 * A pending second step: after sign-up or a correct password (signup/login),
 * or while turning two-step on in settings (setup).
 * Only a hash of the emailed code is stored. MongoDB removes the document after `expiresAt`.
 */
const authChallengeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: { type: String, enum: CHALLENGE_PURPOSES, required: true },
    method: { type: String, enum: ['email', 'totp'], required: true },
    codeHash: String,
    codeExpiresAt: Date,
    lastSentAt: Date,
    attempts: { type: Number, default: 0 },
    lockedUntil: Date,
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + CHALLENGE_TTL_MINUTES * 60 * 1000),
    },
  },
  { timestamps: true },
);

authChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('AuthChallenge', authChallengeSchema);
