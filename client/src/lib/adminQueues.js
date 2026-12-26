/** The admin queues, in the order they appear on the overview. `count` is a key of GET /admin/summary. */
export const QUEUES = [
  {
    count: 'pendingVerification',
    to: '/admin/verification',
    title: 'Waiting for verification',
  },
  {
    count: 'pendingListings',
    to: '/admin/listings',
    title: 'Listings to review',
    waiting: ['listing is waiting for review.', 'listings are waiting for review.'],
  },
  {
    count: 'openDisputes',
    to: '/admin/disputes',
    title: 'Open disputes',
    waiting: ['dispute is open.', 'disputes are open.'],
  },
  {
    count: 'openReports',
    to: '/admin/reports',
    title: 'Open reports',
    waiting: ['report is open.', 'reports are open.'],
  },
];
