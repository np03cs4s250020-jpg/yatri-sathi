import mongoose from 'mongoose';
import Listing, { PUBLIC_LISTING } from '../models/Listing.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import { badgeFor } from '../services/badge.service.js';

const NOT_FOUND = { error: 'We could not find this host' };
const MAX_LISTINGS = 50;

/** A listing on a public page: the approximate area only, never the pin or directions. */
function publicListing(l) {
  return {
    id: l.id,
    type: l.type,
    title: l.title,
    area: l.location.area,
    city: l.location.city,
    photo: l.photos[0] ? { url: l.photos[0].url, alt: l.photos[0].alt || '' } : null,
    price: l.type === 'trek' ? l.pricePerDay : l.pricePerPerson,
    durationMins: l.durationMins ?? null,
    durationDays: l.durationDays ?? null,
    capacity: l.capacity,
    rating: { average: l.ratingAverage, count: l.ratingCount },
  };
}

/** Average and number of the reviews travellers can see, over all of this person's listings. */
async function reviewSummary(ownerId) {
  const listings = await Listing.distinct('_id', { owner: ownerId });
  const [sum] = await Review.aggregate([
    { $match: { listing: { $in: listings }, hidden: { $ne: true } } },
    { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$ratings.overall' } } },
  ]);
  return { count: sum?.count ?? 0, average: sum ? Math.round(sum.average * 10) / 10 : null };
}

/**
 * GET /api/hosts/:id: what anyone can see about a host or guide (US-025). Fields are listed one
 * by one, so nothing new on the user (email, licence number, documents) becomes public by accident.
 */
export async function getHost(req, res, next) {
  try {
    const { id } = req.params;
    const user =
      mongoose.isValidObjectId(id) &&
      (await User.findOne({
        _id: id,
        role: { $in: ['host', 'guide'] },
        emailVerified: true,
        isSuspended: { $ne: true },
      }));
    if (!user) return res.status(404).json(NOT_FOUND);

    const [listings, reviews] = await Promise.all([
      Listing.find({ ...PUBLIC_LISTING, owner: user._id })
        .sort({ createdAt: -1 })
        .limit(MAX_LISTINGS),
      reviewSummary(user._id),
    ]);
    return res.json({
      host: {
        id: user.id,
        name: user.name,
        role: user.role,
        avatarUrl: user.avatarUrl || null,
        bio: user.bio || '',
        languages: user.languages,
        area: user.area || null,
        experienceYears: user.experienceYears ?? null,
        regions: user.role === 'guide' ? user.regions : [],
        badge: badgeFor(user),
        listings: listings.map(publicListing),
        reviews,
      },
    });
  } catch (err) {
    return next(err);
  }
}
