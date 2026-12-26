import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

export const LISTING_TYPES = ['experience', 'trek'];
export const LISTING_STATUSES = ['draft', 'pending', 'live', 'hidden'];

/** What travellers can find. Every public query on listings must start from this. */
export const PUBLIC_LISTING = Object.freeze({ status: 'live', ownerSuspended: { $ne: true } });

const locationSchema = new mongoose.Schema(
  {
    area: { type: String, required: true, trim: true }, // approximate area shown to everyone
    city: { type: String, required: true, trim: true },
    // GeoJSON point [lng, lat]. Exact position: only shown after a paid booking.
    point: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: {
        type: [Number],
        validate: {
          validator: (v) => v.length === 2 && Math.abs(v[0]) <= 180 && Math.abs(v[1]) <= 90,
          message: 'coordinates must be [lng, lat]',
        },
      },
    },
    directions: { type: String, select: false }, // private: only after a paid booking
  },
  { _id: false },
);

const listingSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: LISTING_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, maxlength: 5000 },
    category: { type: String, required: true, trim: true },
    location: { type: locationSchema, required: true },
    photos: [{ url: String, key: String, alt: String }],
    pricePerPerson: { type: Number, min: 0 }, // experiences (NPR)
    pricePerDay: { type: Number, min: 0 }, // treks (NPR)
    durationMins: { type: Number, min: 0 }, // experiences
    durationDays: { type: Number, min: 0 }, // treks
    capacity: { type: Number, required: true, min: 1 },
    languages: [{ type: String, trim: true }],
    festivals: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Festival' }], // confirmed by host
    suggestedFestivals: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Festival' }],
    status: { type: String, enum: LISTING_STATUSES, default: 'draft' },
    // Set while the owner is suspended, so `status` is unchanged when they are reactivated.
    ownerSuspended: { type: Boolean, default: false },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

listingSchema.index({ title: 'text', description: 'text', category: 'text' });
listingSchema.index({ 'location.point': '2dsphere' });
listingSchema.index({ status: 1, type: 1, category: 1 });
listingSchema.index({ owner: 1 });
listingSchema.index({ festivals: 1 });

hidePrivateFields(listingSchema, { paths: ['location.directions'] });

export default mongoose.model('Listing', listingSchema);
