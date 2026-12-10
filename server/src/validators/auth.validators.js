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

export const verifyCodeRules = [
  body('code')
    .isString()
    .withMessage('Enter the code')
    .trim()
    .notEmpty()
    .withMessage('Enter the code')
    .isLength({ max: 20 })
    .withMessage('That code is too long'),
  body('method')
    .optional()
    .isIn(['email', 'totp', 'backup'])
    .withMessage('Choose email, authenticator app or backup code'),
  body('trustDevice').optional().isBoolean().withMessage('trustDevice must be true or false'),
];

export const setupRules = [
  body('method').isIn(['email', 'totp']).withMessage('Choose email or authenticator app'),
];

export const confirmSetupRules = [
  ...setupRules,
  body('code').isString().trim().notEmpty().withMessage('Enter the 6-digit code'),
];

export const passwordRules = [
  body('password').isString().notEmpty().withMessage('Enter your password'),
];

export const forgotPasswordRules = [
  body('email')
    .isString()
    .withMessage('Please enter a valid email address')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
];

const tokenRule = body('token')
  .isString()
  .withMessage('This link is not complete. Open it again from the email.')
  .isLength({ min: 20, max: 100 })
  .withMessage('This link is not complete. Open it again from the email.');

export const resetCheckRules = [tokenRule];

export const resetPasswordRules = [
  tokenRule,
  body('password')
    .isString()
    .withMessage('Password must be at least 8 characters')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .isLength({ max: 128 })
    .withMessage('Password must be 128 characters or fewer')
    .matches(/\d/)
    .withMessage('Include at least one number'),
];
