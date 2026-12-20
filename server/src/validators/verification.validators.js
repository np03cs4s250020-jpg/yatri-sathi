import { body } from 'express-validator';

const isGuide = (value, { req }) => req.user.role === 'guide';
const isNotGuide = (value, { req }) => req.user.role !== 'guide';

// As printed on the card, e.g. "TG-04417" or "TG/123/2079".
export const LICENCE_NO = /^[A-Za-z0-9][A-Za-z0-9 \-/]{2,29}$/;
const MAX_YEARS_AHEAD = 20;

/** Today's date in Nepal as YYYY-MM-DD, so a licence counts as valid all through its last day. */
export function nepalToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Text fields sent with the documents: only trekking guides have a licence (US-020). */
export const verificationRules = [
  body(['licenceNo', 'licenceExpiry'])
    .if(isNotGuide)
    .not()
    .exists()
    .withMessage('Only trekking guides add a licence'),
  body('licenceNo')
    .if(isGuide)
    .isString()
    .withMessage('Enter your licence number')
    .trim()
    .notEmpty()
    .withMessage('Enter your licence number')
    .matches(LICENCE_NO)
    .withMessage('Enter the licence number as printed: letters, numbers, dashes or slashes'),
  body('licenceExpiry')
    .if(isGuide)
    .isString()
    .withMessage('Enter the expiry date')
    .trim()
    .notEmpty()
    .withMessage('Enter the expiry date')
    .bail()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Enter the expiry date as a date')
    .bail()
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('Enter the expiry date as a date')
    .bail()
    .custom((value) => {
      const today = nepalToday();
      if (value < today) throw new Error('Licence has expired');
      if (value.slice(0, 4) > String(Number(today.slice(0, 4)) + MAX_YEARS_AHEAD)) {
        throw new Error('Check the expiry date');
      }
      return true;
    }),
];
