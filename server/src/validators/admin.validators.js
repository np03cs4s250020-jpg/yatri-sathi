import { body, query } from 'express-validator';
import { ROLES } from '../models/User.js';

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

export const REASON_MAX = 500;

export const decisionRules = [
  body('decision')
    .isString()
    .bail()
    .isIn(['approved', 'rejected'])
    .withMessage('Choose approve or reject'),
  body('reason')
    .if(body('decision').equals('rejected'))
    .isString()
    .withMessage('Say what needs to be fixed')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Say what needs to be fixed')
    .isLength({ max: REASON_MAX })
    .withMessage(`Keep the note to ${REASON_MAX} characters or fewer`),
  // The request the admin was looking at, so newer documents are never approved unseen.
  body('submittedAt').optional({ values: 'null' }).isISO8601().withMessage('Reload the request'),
];

export const userSearchRules = [
  query('q')
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage('Search with 100 characters or fewer'),
  query('role').optional().isString().bail().isIn(ROLES).withMessage('Choose a role from the list'),
  query('suspended').optional().isString().bail().isIn(['true']).withMessage('Use suspended=true'),
  pageRule,
];

export const suspensionRules = [
  body('suspended')
    .isBoolean({ strict: true })
    .withMessage('Say whether to suspend or reactivate the account'),
];
