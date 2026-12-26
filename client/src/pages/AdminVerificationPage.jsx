import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import VerificationDetail from '../components/admin/VerificationDetail.jsx';
import { Alert, Avatar, Chip, Pager } from '../components/ui/index.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';
import { shortDate, waitingFor } from '../lib/verification.js';

const FILTERS = [
  ['pending', 'Waiting'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
];
const EMPTY = {
  pending: 'Nothing to review. New requests from hosts and guides appear here.',
  approved: 'Nobody has been approved yet.',
  rejected: 'Nobody has been rejected.',
};
const ROLE = { host: 'Host', guide: 'Guide' };

/** /admin/verification: people waiting on the left, oldest first, and their documents (US-022). */
export default function AdminVerificationPage() {
  const [params, setParams] = useSearchParams();
  const status = EMPTY[params.get('status')] ? params.get('status') : 'pending';
  const [page, setPage] = useState(1);
  const [queue, setQueue] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const [version, setVersion] = useState(0); // bumped after a decision to load the queue again

  useEffect(() => {
    let live = true;
    api
      .get('/admin/verifications', { params: { status, page } })
      .then(({ data }) => {
        if (!live) return;
        setError(null);
        setQueue({ ...data, status });
        setSelected(data.items[0]?.id ?? null);
      })
      .catch((err) => live && setError(formError(err).message));
    return () => {
      live = false;
    };
  }, [status, page, version]);

  useEffect(() => {
    if (!selected) return undefined;
    let live = true;
    api
      .get(`/admin/verifications/${selected}`)
      .then(({ data }) => live && setDetail(data.verification))
      .catch((err) => live && setError(formError(err).message));
    return () => {
      live = false;
    };
  }, [selected]);

  function decided(v) {
    setDone(v.status === 'approved' ? `${v.name} is approved.` : `${v.name} will see your note.`);
    setVersion((n) => n + 1);
  }

  function filter(next) {
    setDone(null);
    setPage(1);
    setParams(next === 'pending' ? {} : { status: next });
  }

  const ready = queue?.status === status;
  const person = detail?.id === selected ? detail : null;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">
            Trust
          </span>
          <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
            Verification queue
          </h1>
        </div>
        <div role="group" aria-label="Show requests" className="flex flex-wrap gap-2">
          {FILTERS.map(([key, label]) => (
            <Chip key={key} on={status === key} onClick={() => filter(key)}>
              {label}
              {queue && ` · ${queue.counts[key]}`}
            </Chip>
          ))}
        </div>
      </div>

      {done && <Alert tone="success">{done}</Alert>}
      {error && <Alert>{error}</Alert>}
      {!ready && !error && (
        <p role="status" className="m-0 text-slate">
          Loading…
        </p>
      )}

      {ready && queue.items.length === 0 && (
        <p className="m-0 rounded-panel bg-mist p-6 text-ink-2">{EMPTY[status]}</p>
      )}

      {ready && queue.items.length > 0 && (
        <div className="grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
          <div className="rounded-[24px] p-2 shadow-[inset_0_0_0_1.5px_var(--color-line)]">
            <ul aria-label="Requests" className="m-0 flex list-none flex-col gap-1 p-0">
              {queue.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={item.id === selected ? 'true' : undefined}
                    onClick={() => setSelected(item.id)}
                    className={[
                      'flex w-full cursor-pointer items-center gap-3 rounded-2xl border-0 p-3.5 text-left',
                      item.id === selected
                        ? 'bg-marigold-tint shadow-[inset_0_0_0_2px_var(--color-midnight)]'
                        : 'bg-transparent hover:bg-mist',
                    ].join(' ')}
                  >
                    <Avatar user={item} size={32} />
                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                      <b className="truncate">{item.name}</b>
                      <span className="truncate text-[13px] text-slate">
                        {[ROLE[item.role], item.area].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="flex flex-col items-end text-[13px] leading-tight">
                      <b>
                        {item.renewal
                          ? 'Licence renewal'
                          : item.role === 'guide'
                            ? 'ID + licence'
                            : 'ID'}
                      </b>
                      <span className="text-slate">
                        {status === 'pending'
                          ? waitingFor(item.submittedAt)
                          : shortDate(item.reviewedAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <Pager {...queue} shown={queue.items.length} onPage={setPage} />
          </div>
          {person ? (
            <VerificationDetail key={person.id} verification={person} onDecided={decided} />
          ) : (
            !error && (
              <p role="status" className="m-0 text-slate">
                Loading…
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}
