import { body } from 'express-validator';
import { BIO_MAX } from '../models/User.js';

/** Fields every user can edit on their own profile. All optional: only what is sent changes. */
export const profileRules = [
  body('name')
    .optional()
    .isString()
    .withMessage('Please enter your name')
    .trim()
    .notEmpty()
    .withMessage('Please enter your name')
    .isLength({ max: 80 })
    .withMessage('Name must be 80 characters or fewer'),
  body('country')
    .optional()
    .isString()
    .withMessage('Please enter your country')
    .trim()
    .notEmpty()
    .withMessage('Please enter your country')
    .isLength({ max: 60 })
    .withMessage('Country must be 60 characters or fewer'),
  body('languages').optional().isArray({ max: 10 }).withMessage('Add up to 10 languages'),
  body('languages.*')
    .isString()
    .withMessage('Each language must be text')
    .trim()
    .notEmpty()
    .withMessage('A language cannot be empty')
    .isLength({ max: 40 })
    .withMessage('Each language must be 40 characters or fewer'),
  body('bio')
    .optional()
    .isString()
    .withMessage('Your bio must be text')
    .trim()
    .isLength({ max: BIO_MAX })
    .withMessage(`Keep your bio to ${BIO_MAX} characters or fewer`),
];
