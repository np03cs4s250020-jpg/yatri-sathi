import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

export const ROLES = ['traveller', 'host', 'guide', 'admin'];
export const PUBLIC_ROLES = ['traveller', 'host', 'guide']; // roles anyone can sign up as
// These accounts handle payouts, private addresses or moderation, so two-step sign-in is required.
export const TWO_STEP_REQUIRED_ROLES = ['host', 'guide', 'admin'];
export const TWO_STEP_METHODS = ['email', 'totp'];

const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;
export const VERIFICATION_STATUSES = ['none', 'pending', 'approved', 'rejected'];
export const BIO_MAX = 500;
// Trekking regions a licensed guide can say they work in (a fixed list keeps search filters clean).
export const TREK_REGIONS = [
  'Everest',
  'Annapurna',
  'Langtang',
  'Manaslu',
  'Mustang',
  'Dolpo',
  'Kanchenjunga',
  'Makalu',
  'Rolwaling',
  'Far West',
];

const verificationSchema = new mongoose.Schema(
  {
    status: { type: String, enum: VERIFICATION_STATUSES, default: 'none' },
    idDocKey: { type: String, select: false }, // private storage key (front of the ID)
    idDocBackKey: { type: String, select: false }, // back of the ID, for documents that have one
    submittedAt: Date, // when the documents were last sent for review
    licenceNo: { type: String, trim: true },
    licenceExpiry: Date, // of the licence last sent, which may still be waiting for review
    approvedLicenceExpiry: Date, // of the licence last approved: the badge depends on this one
    licenceDocKey: { type: String, select: false }, // private storage key
    rejectionReason: String,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
  },
  { _id: false },
);

const twoStepSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    method: { type: String, enum: TWO_STEP_METHODS },
    totpSecret: { type: String, select: false }, // encrypted (AES-256-GCM)
    pendingTotpSecret: { type: String, select: false }, // encrypted, until the first code is confirmed
    lastTotpStep: { type: Number, select: false }, // stops the same app code being used twice
    backupCodes: { type: [String], select: false }, // HMAC hashes; each is removed once used
    // Bumped when two-step changes, so every "trusted device" cookie stops working.
    trustVersion: { type: Number, default: 0 },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    emailVerified: { type: Boolean, default: false },
    role: { type: String, enum: ROLES, default: 'traveller' },
    country: { type: String, trim: true },
    bio: { type: String, trim: true, maxlength: BIO_MAX },
    avatarUrl: String,
    avatarKey: { type: String, select: false }, // storage key, so a replaced photo can be deleted
    languages: [{ type: String, trim: true }],
    // Host and guide profile
    area: { type: String, trim: true, maxlength: 80 }, // e.g. "Pokhara, Lakeside" (never the address)
    experienceYears: { type: Number, min: 0, max: 60 },
    regions: [{ type: String, enum: TREK_REGIONS }], // guides only
    verification: { type: verificationSchema, default: () => ({}) },
    isSuspended: { type: Boolean, default: false },
    suspendedAt: Date,
    suspendedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // Bumped when the password is reset, so every older session cookie stops working.
    sessionVersion: { type: Number, default: 0 },
    twoStep: { type: twoStepSchema, default: () => ({}) },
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

/** True when this account must use two-step sign-in (or has turned it on). */
userSchema.methods.twoStepRequired = function twoStepRequired() {
  return TWO_STEP_REQUIRED_ROLES.includes(this.role);
};

hidePrivateFields(userSchema, {
  paths: [
    'passwordHash',
    'avatarKey',
    'verification.idDocKey',
    'verification.idDocBackKey',
    'verification.licenceDocKey',
    'twoStep.totpSecret',
    'twoStep.pendingTotpSecret',
    'twoStep.lastTotpStep',
    'twoStep.backupCodes',
  ],
});

export default mongoose.model('User', userSchema);
