import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

const memorySchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    story: { type: String, maxlength: 5000 },
    photos: [{ url: String, key: String, alt: String }],
    festival: { type: mongoose.Schema.Types.ObjectId, ref: 'Festival' },
    visibility: { type: String, enum: ['private', 'public'], default: 'private' },
  },
  { timestamps: true },
);

memorySchema.index({ author: 1, createdAt: -1 });
memorySchema.index({ visibility: 1, createdAt: -1 });

hidePrivateFields(memorySchema);

export default mongoose.model('Memory', memorySchema);
