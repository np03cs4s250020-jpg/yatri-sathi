import { body } from 'express-validator';
import { PUBLIC_ROLES } from '../models/User.js';

export const registerRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Please enter your name')
    .isLength({ max: 80 })
    .withMessage('Name must be 80 characters or fewer'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .withMessage('Password must be at least 8 characters')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .isLength({ max: 128 })
    .withMessage('Password must be 128 characters or fewer'),
  body('country').trim().notEmpty().withMessage('Please enter your country').isLength({ max: 60 }),
  body('role').optional().isIn(PUBLIC_ROLES).withMessage('Choose traveller, host or guide'),
];

export const loginRules = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .withMessage('Please enter your password')
    .notEmpty()
    .withMessage('Please enter your password'),
];
