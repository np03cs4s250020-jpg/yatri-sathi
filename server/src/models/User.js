import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

export const ROLES = ['traveller', 'host', 'guide', 'admin'];
export const PUBLIC_ROLES = ['traveller', 'host', 'guide']; // roles anyone can sign up as

const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;
export const VERIFICATION_STATUSES = ['none', 'pending', 'approved', 'rejected'];

const verificationSchema = new mongoose.Schema(
  {
    status: { type: String, enum: VERIFICATION_STATUSES, default: 'none' },
    idDocKey: { type: String, select: false }, // S3 key in the private bucket
    licenceNo: { type: String, trim: true },
    licenceExpiry: Date,
    licenceDocKey: { type: String, select: false }, // S3 key in the private bucket
    rejectionReason: String,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'traveller' },
    country: { type: String, trim: true },
    bio: { type: String, maxlength: 1000 },
    avatarUrl: String,
    languages: [{ type: String, trim: true }],
    verification: { type: verificationSchema, default: () => ({}) },
    isSuspended: { type: Boolean, default: false },
  },
  { timestamps: true },
);

userSchema.index({ role: 1, 'verification.status': 1 });

// Set `user.password = 'plain text'`; it is hashed before validation and never stored as is.
userSchema.virtual('password').set(function setPassword(plain) {
  this._plainPassword = plain;
});

userSchema.pre('validate', async function hashPassword() {
  if (this._plainPassword) {
    this.passwordHash = await bcrypt.hash(this._plainPassword, BCRYPT_ROUNDS);
    this._plainPassword = undefined;
  }
});

userSchema.methods.checkPassword = function checkPassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

hidePrivateFields(userSchema, {
  paths: ['passwordHash', 'verification.idDocKey', 'verification.licenceDocKey'],
});

export default mongoose.model('User', userSchema);
