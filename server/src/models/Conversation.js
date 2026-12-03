import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

const conversationSchema = new mongoose.Schema(
  {
    participants: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: { validator: (v) => v.length === 2, message: 'a conversation has two people' },
    },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing' },
    lastMessageAt: Date,
  },
  { timestamps: true },
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

hidePrivateFields(conversationSchema);

export default mongoose.model('Conversation', conversationSchema);
