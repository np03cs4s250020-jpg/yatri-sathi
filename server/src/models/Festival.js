import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

const festivalSchema = new mongoose.Schema(
  {
    nameEn: { type: String, required: true, trim: true },
    nameNe: { type: String, trim: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    region: { type: String, required: true, trim: true },
    categories: [{ type: String, trim: true }], // used for festival-listing matching
    description: String,
    etiquette: [String],
    keyDays: [{ date: Date, name: String, description: String, _id: false }],
    confirmed: { type: Boolean, default: false }, // false = provisional (lunar calendar)
    dateSource: String,
    linkedListings: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Listing' }],
  },
  { timestamps: true },
);

festivalSchema.index({ start: 1, end: 1 });
festivalSchema.index({ region: 1 });

hidePrivateFields(festivalSchema);

export default mongoose.model('Festival', festivalSchema);
