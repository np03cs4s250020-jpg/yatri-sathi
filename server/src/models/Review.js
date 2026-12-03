import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

const rating = { type: Number, required: true, min: 1, max: 5 };

const reviewSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    ratings: {
      overall: rating,
      authenticity: rating,
      hospitality: rating,
      value: rating,
    },
    text: { type: String, maxlength: 2000 },
    hidden: { type: Boolean, default: false }, // set by admin moderation
  },
  { timestamps: true },
);

reviewSchema.index({ booking: 1 }, { unique: true }); // one review per completed booking
reviewSchema.index({ listing: 1, createdAt: -1 });

hidePrivateFields(reviewSchema);

export default mongoose.model('Review', reviewSchema);
