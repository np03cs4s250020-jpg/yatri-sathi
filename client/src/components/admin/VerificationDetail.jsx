import { ROLE_LABELS } from '../../auth/roles.js';
import { longDate, monthYear, shortDate } from '../../lib/verification.js';
import { Avatar, Icon, Tag } from '../ui/index.js';
import DecisionForm from './DecisionForm.jsx';
import DocumentCard from './DocumentCard.jsx';

const DOCUMENT_LABELS = {
  front: 'ID · front',
  back: 'ID · back',
  licence: 'Guide licence',
};

function StatusTag({ v }) {
  if (v.status === 'approved') return <Tag tone="success">Approved {shortDate(v.reviewedAt)}</Tag>;
  if (v.status === 'rejected') return <Tag tone="error">Rejected {shortDate(v.reviewedAt)}</Tag>;
  return <Tag tone="warning">Sent {shortDate(v.submittedAt)}</Tag>;
}

/** One person's request: who they are, their private documents and their licence. */
export default function VerificationDetail({ verification: v, onDecided }) {
  return (
    <section
      aria-labelledby="person-h"
      className="flex flex-col gap-5 rounded-[24px] p-5 shadow-[inset_0_0_0_1.5px_var(--color-line)] sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar user={v} size={64} />
          <span className="flex min-w-0 flex-col">
            <h2 id="person-h" className="m-0 text-2xl leading-tight font-semibold">
              {v.name}
            </h2>
            <span className="text-sm break-words text-slate">
              {[ROLE_LABELS[v.role], `joined ${monthYear(v.joinedAt)}`, v.email].join(' · ')}
            </span>
          </span>
        </div>
        <span className="flex flex-wrap gap-2">
          {v.renewal && <Tag>Licence renewal</Tag>}
          <StatusTag v={v} />
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {v.documents.map((d) => (
          <DocumentCard key={d.kind} personId={v.id} label={DOCUMENT_LABELS[d.kind]} {...d} />
        ))}
      </div>

      {v.licence && (
        <dl className="m-0 grid gap-4 rounded-panel bg-mist p-5 sm:grid-cols-3">
          {[
            ['Licence number', v.licence.number],
            ['Expiry', longDate(v.licence.expiry)],
            ['Name on account', v.name],
          ].map(([term, value]) => (
            <div key={term} className="flex flex-col gap-1">
              <dt className="text-[13px] font-semibold text-slate">{term}</dt>
              <dd className="m-0 font-semibold">{value || 'Not given'}</dd>
            </div>
          ))}
        </dl>
      )}

      {v.status === 'rejected' && v.rejectionReason && (
        <div className="flex items-start gap-3 rounded-2xl bg-error-tint px-4 py-3.5">
          <Icon name="alert" size={20} className="mt-0.5 text-error" />
          <span className="text-sm">
            <b>Note sent:</b> {v.rejectionReason}
          </span>
        </div>
      )}
      {v.status === 'pending' && <DecisionForm verification={v} onDecided={onDecided} />}
      {v.status !== 'pending' && v.reviewedBy && (
        <span className="text-sm text-slate">
          Decided by {v.reviewedBy} on {shortDate(v.reviewedAt)}
        </span>
      )}
    </section>
  );
}
