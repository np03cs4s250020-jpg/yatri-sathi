import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

export const REPORT_TARGETS = ['Listing', 'Review', 'Memory', 'Message'];

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: REPORT_TARGETS, required: true },
    target: { type: mongoose.Schema.Types.ObjectId, refPath: 'targetType', required: true },
    reason: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: ['open', 'actioned', 'dismissed'], default: 'open' },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ targetType: 1, target: 1 });

hidePrivateFields(reportSchema);

export default mongoose.model('Report', reportSchema);
