import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

// Payouts are recorded by an admin after paying the host outside the app.
const payoutSchema = new mongoose.Schema(
  {
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    bookings: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true }],
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ['esewa', 'bank_transfer', 'cash'], required: true },
    reference: { type: String, trim: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    paidOn: { type: Date, required: true },
  },
  { timestamps: true },
);

payoutSchema.index({ host: 1, paidOn: -1 });
payoutSchema.index({ bookings: 1 });

hidePrivateFields(payoutSchema);

export default mongoose.model('Payout', payoutSchema);
