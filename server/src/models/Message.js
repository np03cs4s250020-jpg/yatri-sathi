import mongoose from 'mongoose';
import { hidePrivateFields } from './plugins.js';

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    readAt: Date,
  },
  { timestamps: true },
);

messageSchema.index({ conversation: 1, createdAt: 1 });

hidePrivateFields(messageSchema);

export default mongoose.model('Message', messageSchema);
