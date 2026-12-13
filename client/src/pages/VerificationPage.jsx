import { useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth.js';
import DocumentTile from '../components/verification/DocumentTile.jsx';
import { Alert, Button, Icon, Tag } from '../components/ui/index.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';
import { documentProblem, shortDate } from '../lib/verification.js';

// Sathi stays quiet on ID screens, so this page has no mascot or speech bubbles.

function statusTag(v) {
  if (v.status === 'pending') return <Tag>Under review · sent {shortDate(v.submittedAt)}</Tag>;
  if (v.status === 'approved')
    return <Tag tone="success">Approved{v.reviewedAt ? ` · ${shortDate(v.reviewedAt)}` : ''}</Tag>;
  if (v.status === 'rejected') return <Tag tone="error">Needs new documents</Tag>;
  return <Tag tone="warning">Not sent yet</Tag>;
}

const STEPS = [
  'You upload your government ID.',
  'Our team checks it by hand, usually within 2 working days.',
  'Once approved, travellers see a verified badge on your profile and listings.',
];

/** /host/verification — hosts and guides send their ID for review (US-019). */
export default function VerificationPage() {
  const { setUser } = useAuth();
  const [verification, setVerification] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [files, setFiles] = useState({ front: null, back: null });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let live = true;
    api
      .get('/verification/me')
      .then(({ data }) => live && setVerification(data.verification))
      .catch((err) => live && setLoadError(formError(err).message));
    return () => {
      live = false;
    };
  }, []);

  function choose(side, file) {
    const problem = documentProblem(file);
    setMessage(null);
    setErrors((e) => ({ ...e, [side]: problem }));
    setFiles((f) => ({ ...f, [side]: problem ? null : file }));
  }

  async function send(e) {
    e.preventDefault();
    if (!files.front) {
      setErrors((x) => ({ ...x, front: 'Upload the front of your ID' }));
      return;
    }
    const body = new FormData();
    body.append('front', files.front);
    if (files.back) body.append('back', files.back);
    setSending(true);
    setMessage(null);
    try {
      const { data } = await api.post('/verification/id', body);
      setVerification(data.verification);
      setUser(data.user);
      setFiles({ front: null, back: null });
      setMessage({ tone: 'success', text: 'Thanks, your ID is with our team for review.' });
    } catch (err) {
      const { message: text, fields } = formError(err);
      setErrors(fields);
      setMessage({ tone: 'error', text });
    } finally {
      setSending(false);
    }
  }

  const canSend = verification && ['none', 'rejected'].includes(verification.status);
  const sentAt = !canSend && verification ? shortDate(verification.submittedAt) : null;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">
          Trust
        </span>
        <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
          Verification
        </h1>
      </div>

      {loadError && <Alert>{loadError}</Alert>}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <form onSubmit={send} noValidate className="flex flex-col gap-5">
          <section
            aria-labelledby="id-heading"
            aria-busy={!verification && !loadError}
            className="flex flex-col gap-4 rounded-[24px] bg-white p-7 shadow-[inset_0_0_0_1.5px_var(--color-line)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 id="id-heading" className="m-0 text-xl font-semibold tracking-[-0.02em]">
                  Government ID
                </h2>
                <span className="text-sm text-slate">Citizenship certificate or passport</span>
              </div>
              {verification && statusTag(verification)}
            </div>

            {verification?.status === 'rejected' && verification.rejectionReason && (
              <div className="flex items-start gap-3 rounded-2xl bg-error-tint px-4 py-3.5">
                <Icon name="alert" size={20} className="mt-0.5 text-error" />
                <span className="text-sm">
                  <b>
                    Note from our team
                    {verification.reviewedAt ? ` (${shortDate(verification.reviewedAt)})` : ''}:
                  </b>{' '}
                  {verification.rejectionReason}
                </span>
              </div>
            )}

            {verification && (
              <div className="flex flex-col gap-4 sm:flex-row">
                <DocumentTile
                  label="Front of your ID"
                  file={files.front}
                  error={errors.front}
                  sentAt={sentAt}
                  onChoose={canSend ? (f) => choose('front', f) : undefined}
                />
                {(canSend || verification.idDocument?.back) && (
                  <DocumentTile
                    label="Back of your ID"
                    optional={canSend}
                    file={files.back}
                    error={errors.back}
                    sentAt={sentAt}
                    onChoose={canSend ? (f) => choose('back', f) : undefined}
                  />
                )}
              </div>
            )}
          </section>

          {message && <Alert tone={message.tone}>{message.text}</Alert>}

          {canSend && (
            <Button type="submit" size="lg" className="self-start" disabled={sending}>
              {sending ? 'Sending…' : 'Send for review'}
            </Button>
          )}
        </form>

        <aside className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 rounded-card bg-mist p-[22px]">
            <h2 className="m-0 text-xl font-semibold tracking-[-0.02em]">What happens</h2>
            <ol className="m-0 flex list-none flex-col gap-3 p-0 text-sm">
              {STEPS.map((step, i) => (
                <li key={step} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={[
                      'flex size-[26px] flex-none items-center justify-center rounded-full text-xs font-semibold text-white',
                      ['bg-success', 'bg-midnight', 'bg-slate'][i],
                    ].join(' ')}
                  >
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex items-start gap-3 rounded-card bg-mist p-[22px]">
            <Icon name="lock" size={22} className="text-glacier" />
            <span className="text-sm text-ink-2">
              Documents are stored encrypted in a private store. Travellers never see them, only
              that you’re verified.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
