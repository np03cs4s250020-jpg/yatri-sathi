import { query } from 'express-validator';

/** Statuses an admin can list: everyone who has sent documents. */
export const QUEUE_STATUSES = ['pending', 'approved', 'rejected'];

const pageRule = query('page')
  .optional()
  .isInt({ min: 1, max: 100000 })
  .withMessage('Page must be a number from 1')
  .toInt();

export const verificationQueueRules = [
  query('status')
    .optional()
    .isString()
    .bail()
    .isIn(QUEUE_STATUSES)
    .withMessage('Status must be pending, approved or rejected'),
  pageRule,
];
