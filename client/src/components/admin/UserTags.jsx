import { Tag } from '../ui/index.js';

/** What has been checked: the ID or licence for hosts and guides, the email for everyone else. */
export function CheckTag({ user: u }) {
  if (u.role === 'host' || u.role === 'guide') {
    if (u.licenceState === 'expired') return <Tag tone="error">Licence expired</Tag>;
    if (u.licenceState === 'expiring' && u.verificationStatus === 'approved')
      return <Tag tone="warning">Licence expiring</Tag>;
    const what = u.role === 'guide' ? 'Licence' : 'ID';
    if (u.verificationStatus === 'approved') return <Tag tone="verified">{what} checked</Tag>;
    if (u.verificationStatus === 'pending') return <Tag tone="warning">{what} pending</Tag>;
    if (u.verificationStatus === 'rejected') return <Tag tone="error">{what} rejected</Tag>;
    return <Tag>{what} not sent</Tag>;
  }
  return u.emailVerified ? <Tag>Email checked</Tag> : <Tag tone="warning">Email not checked</Tag>;
}

export function StatusTag({ user: u }) {
  return u.isSuspended ? <Tag tone="error">Suspended</Tag> : <Tag tone="success">Active</Tag>;
}
