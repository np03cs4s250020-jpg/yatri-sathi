import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

export const BOOKING_STATUSES = [
  'pending',
  'paid_held',
  'confirmed',
  'completed',
  'cancelled',
  'refunded',
];

const bookingSchema = new mongoose.Schema(
  {
    traveller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    slot: { type: mongoose.Schema.Types.ObjectId, ref: 'Slot', required: true },
    guests: { type: Number, required: true, min: 1 },
    amount: { type: Number, required: true, min: 0 }, // computed on the server, NPR
    message: { type: String, maxlength: 1000 },
    status: { type: String, enum: BOOKING_STATUSES, default: 'pending' },
    esewa: {
      transactionUuid: { type: String },
      refId: String,
      verifiedAt: Date,
    },
    cancelledAt: Date,
    refundAmount: { type: Number, min: 0 },
  },
  { timestamps: true },
);

bookingSchema.index({ traveller: 1, createdAt: -1 });
bookingSchema.index({ listing: 1, status: 1 });
bookingSchema.index({ slot: 1 });
bookingSchema.index({ 'esewa.transactionUuid': 1 }, { unique: true, sparse: true });

hidePrivateFields(bookingSchema);

export default mongoose.model('Booking', bookingSchema);
