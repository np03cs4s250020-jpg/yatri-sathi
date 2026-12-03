import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

const slotSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 1 },
    bookedCount: { type: Number, default: 0, min: 0 },
    blocked: { type: Boolean, default: false },
  },
  { timestamps: true },
);

slotSchema.path('end').validate(function validateEnd(end) {
  return !this.start || end > this.start;
}, 'end must be after start');

slotSchema.virtual('spotsLeft').get(function spotsLeft() {
  return Math.max(0, this.capacity - this.bookedCount);
});

slotSchema.index({ listing: 1, start: 1 });

hidePrivateFields(slotSchema);

export default mongoose.model('Slot', slotSchema);
