import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

const disputeSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    openedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    claim: { type: String, required: true, maxlength: 2000 },
    response: { type: String, maxlength: 2000 },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    decision: { type: String, enum: ['full_refund', 'partial_refund', 'no_refund'] },
    refundAmount: { type: Number, min: 0 },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedAt: Date,
  },
  { timestamps: true },
);

disputeSchema.index({ status: 1, createdAt: -1 });
disputeSchema.index({ booking: 1 });

hidePrivateFields(disputeSchema);

export default mongoose.model('Dispute', disputeSchema);
