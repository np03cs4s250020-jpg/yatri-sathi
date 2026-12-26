import { useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth.js';
import DocumentTile from '../components/verification/DocumentTile.jsx';
import { Alert, Button, Icon, Input, Tag } from '../components/ui/index.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';
import { documentProblem, longDate, shortDate, todayYmd } from '../lib/verification.js';

// Sathi stays quiet on ID screens, so this page has no mascot or speech bubbles.

function statusTag(v) {
  if (v.status === 'pending') return <Tag>Pending review · sent {shortDate(v.submittedAt)}</Tag>;
  if (v.status === 'approved')
    return <Tag tone="success">Approved{v.reviewedAt ? ` · ${shortDate(v.reviewedAt)}` : ''}</Tag>;
  if (v.status === 'rejected') return <Tag tone="error">Needs new documents</Tag>;
  return <Tag tone="warning">Not sent yet</Tag>;
}

const STEPS = {
  host: [
    'You upload your government ID.',
    'Our team checks it by hand, usually within 2 working days.',
    'Once approved, travellers see a verified badge on your profile and listings.',
  ],
  guide: [
    'You upload your ID and licence.',
    'Our team checks the licence number and expiry by hand, usually in 2 working days.',
    'Once approved, your treks can go live with a “Licence verified” badge.',
  ],
  renewal: [
    'You upload your renewed licence.',
    'Our team checks the licence number and expiry by hand, usually in 2 working days.',
    'Once approved, your “Licence verified” badge shows the new expiry month.',
  ],
};

/** Problems the browser can spot before sending; the server checks everything again. */
function licenceProblems({ number, expiry }, approvedUntil) {
  const problems = {};
  if (!number.trim()) problems.licenceNo = 'Enter your licence number';
  if (!expiry) problems.licenceExpiry = 'Enter the expiry date';
  else if (expiry < todayYmd()) problems.licenceExpiry = 'Licence has expired';
  else if (approvedUntil && expiry <= approvedUntil)
    problems.licenceExpiry = 'Enter the expiry date of your renewed licence';
  return problems;
}

const sectionClass =
  'flex flex-col gap-4 rounded-[24px] bg-white p-7 shadow-[inset_0_0_0_1.5px_var(--color-line)]';

function SectionHead({ id, title, subtitle, tag }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="m-0 text-xl font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        <span className="text-sm text-slate">{subtitle}</span>
      </div>
      {tag}
    </div>
  );
}

/**
 * /host/verification — hosts send their ID for review (US-019); guides also send their trekking
 * licence (US-020). Once approved, a guide comes back here to send a renewed licence (US-028).
 */
export default function VerificationPage() {
  const { user, setUser } = useAuth();
  const isGuide = user?.role === 'guide';
  const [verification, setVerification] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [files, setFiles] = useState({ front: null, back: null, licence: null });
  const [licence, setLicence] = useState({ number: '', expiry: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let live = true;
    api
      .get('/verification/me')
      .then(({ data }) => {
        if (!live) return;
        setVerification(data.verification);
        setLicence({
          number: data.verification.licence?.number ?? '',
          // A renewed licence has a new date, so the old one is not filled in.
          expiry: data.verification.canRenew ? '' : (data.verification.licence?.expiry ?? ''),
        });
      })
      .catch((err) => live && setLoadError(formError(err).message));
    return () => {
      live = false;
    };
  }, []);

  // Approved before: the ID stays as checked and only the licence is sent again.
  const renewal = Boolean(verification?.licence?.approvedUntil);

  function choose(field, file) {
    const problem = documentProblem(file);
    setMessage(null);
    setErrors((e) => ({ ...e, [field]: problem }));
    setFiles((f) => ({ ...f, [field]: problem ? null : file }));
  }

  function editLicence(field, value) {
    setLicence((l) => ({ ...l, [field]: value }));
    setErrors((e) => ({ ...e, [field === 'number' ? 'licenceNo' : 'licenceExpiry']: null }));
  }

  async function send(e) {
    e.preventDefault();
    // After a rejection, documents already on file are kept unless replaced.
    const problems = {};
    if (!renewal && !files.front && (files.back || !verification.idDocument.front)) {
      problems.front = 'Upload the front of your ID';
    }
    if (isGuide) {
      Object.assign(problems, licenceProblems(licence, verification.licence?.approvedUntil));
      if (!files.licence && (!verification.licence?.document || verification.canRenew)) {
        problems.licence = 'Upload a photo of your licence';
      }
    }
    if (Object.keys(problems).length) {
      setErrors((x) => ({ ...x, ...problems }));
      setMessage(null);
      return;
    }

    const body = new FormData();
    if (isGuide) {
      body.append('licenceNo', licence.number.trim());
      body.append('licenceExpiry', licence.expiry);
    }
    for (const [field, file] of Object.entries(files)) if (file) body.append(field, file);
    setSending(true);
    setMessage(null);
    try {
      const { data } = await api.post('/verification', body);
      setVerification(data.verification);
      setUser(data.user);
      setFiles({ front: null, back: null, licence: null });
      setMessage({
        tone: 'success',
        text: renewal
          ? 'Thanks, your renewed licence is with our team for review.'
          : isGuide
            ? 'Thanks, your ID and licence are with our team for review.'
            : 'Thanks, your ID is with our team for review.',
      });
    } catch (err) {
      const { message: text, fields } = formError(err);
      setErrors(fields);
      setMessage({ tone: 'error', text });
    } finally {
      setSending(false);
    }
  }

  const v = verification;
  const canSend = v && (['none', 'rejected'].includes(v.status) || v.canRenew);
  const sentAt = v?.submittedAt ? shortDate(v.submittedAt) : null;
  const onFile = (has) => (has ? sentAt : null);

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
        <form
          onSubmit={send}
          noValidate
          aria-busy={!v && !loadError}
          className="flex flex-col gap-5"
        >
          {v?.status === 'rejected' && v.rejectionReason && (
            <div className="flex items-start gap-3 rounded-2xl bg-error-tint px-4 py-3.5">
              <Icon name="alert" size={20} className="mt-0.5 text-error" />
              <span className="text-sm">
                <b>Note from our team{v.reviewedAt ? ` (${shortDate(v.reviewedAt)})` : ''}:</b>{' '}
                {v.rejectionReason}
              </span>
            </div>
          )}

          <section aria-labelledby="id-heading" className={sectionClass}>
            <SectionHead
              id="id-heading"
              title="Government ID"
              subtitle="Citizenship certificate or passport"
              tag={v && (renewal ? <Tag tone="success">Checked</Tag> : statusTag(v))}
            />
            {renewal && (
              <p className="m-0 text-sm text-ink-2">
                Your ID is already checked, so there is nothing to send again.
              </p>
            )}
            {v && !renewal && (
              <div className="flex flex-col gap-4 sm:flex-row">
                <DocumentTile
                  label="Front of your ID"
                  file={files.front}
                  error={errors.front}
                  sentAt={onFile(v.idDocument.front)}
                  onChoose={canSend ? (f) => choose('front', f) : undefined}
                />
                {(canSend || v.idDocument.back) && (
                  <DocumentTile
                    label="Back of your ID"
                    optional={canSend}
                    file={files.back}
                    error={errors.back}
                    sentAt={onFile(v.idDocument.back)}
                    onChoose={canSend ? (f) => choose('back', f) : undefined}
                  />
                )}
              </div>
            )}
          </section>

          {isGuide && v && (
            <section aria-labelledby="licence-heading" className={sectionClass}>
              <SectionHead
                id="licence-heading"
                title="Trekking guide licence"
                subtitle="Issued by the Department of Tourism"
                tag={
                  v.canRenew ? (
                    <Tag tone="warning">
                      {v.licence.state === 'expired' ? 'Expired' : 'Expires'}{' '}
                      {longDate(v.licence.approvedUntil)}
                    </Tag>
                  ) : (
                    statusTag(v)
                  )
                }
              />
              {v.canRenew && (
                <p className="m-0 text-sm text-ink-2">
                  {v.licence.state === 'expired'
                    ? 'Send your renewed licence to get your badge back.'
                    : 'Send your renewed licence. Your badge stays while we check it, until the old licence expires.'}
                </p>
              )}
              {canSend ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Licence number"
                    name="licenceNo"
                    autoComplete="off"
                    required
                    maxLength={30}
                    value={licence.number}
                    error={errors.licenceNo}
                    onChange={(e) => editLicence('number', e.target.value)}
                  />
                  <Input
                    label="Expiry date"
                    name="licenceExpiry"
                    type="date"
                    required
                    min={todayYmd()}
                    value={licence.expiry}
                    error={errors.licenceExpiry}
                    onChange={(e) => editLicence('expiry', e.target.value)}
                  />
                </div>
              ) : (
                <dl className="m-0 grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <dt className="text-sm text-slate">Licence number</dt>
                    <dd className="m-0 font-semibold">{v.licence?.number}</dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-sm text-slate">Expiry date</dt>
                    <dd className="m-0 font-semibold">{longDate(v.licence?.expiry)}</dd>
                  </div>
                </dl>
              )}
              <DocumentTile
                label="Licence photo"
                file={files.licence}
                error={errors.licence}
                sentAt={v.canRenew ? null : onFile(v.licence?.document)}
                onChoose={canSend ? (f) => choose('licence', f) : undefined}
              />
            </section>
          )}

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
              {STEPS[renewal ? 'renewal' : isGuide ? 'guide' : 'host'].map((step, i) => (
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
