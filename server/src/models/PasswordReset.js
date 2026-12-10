import mongoose from 'mongoose';

export const RESET_MINUTES = 30;

/**
 * A password reset link. Only a hash of the token is stored, so a database leak can't be used
 * to reset anyone's password. `usedAt` makes it single-use; MongoDB removes it after `expiresAt`.
 */
const passwordResetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    usedAt: Date,
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + RESET_MINUTES * 60 * 1000),
    },
  },
  { timestamps: true },
);

passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('PasswordReset', passwordResetSchema);
