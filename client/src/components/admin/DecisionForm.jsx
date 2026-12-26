import { useState } from 'react';
import api from '../../lib/api.js';
import { formError } from '../../lib/errors.js';
import { Alert, Button, Checkbox, Icon, Input } from '../ui/index.js';

const NOTE_MAX = 500;
const CHECKS = {
  host: ['Every document is readable', 'Name on the ID matches the account'],
  guide: [
    'Every document is readable',
    'Name on the ID matches the account',
    'Licence number and expiry match the form',
    'Name on the licence matches the ID',
    'Checked against the Department of Tourism list',
  ],
};

/** Approve, once every check is ticked, or reject with a note the person will read (US-023). */
export default function DecisionForm({ verification: v, onDecided }) {
  const checks = CHECKS[v.role];
  const [ticked, setTicked] = useState([]);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const firstName = v.name.split(' ')[0];

  const toggle = (check) =>
    setTicked((t) => (t.includes(check) ? t.filter((c) => c !== check) : [...t, check]));

  async function decide(decision) {
    setError(null);
    setNoteError(null);
    if (decision === 'approved' && ticked.length < checks.length) {
      setError('Tick every check before you approve.');
      return;
    }
    if (decision === 'rejected' && !note.trim()) {
      setNoteError('Say what needs to be fixed');
      return;
    }
    setBusy(decision);
    try {
      const { data } = await api.patch(`/admin/verifications/${v.id}`, {
        decision,
        submittedAt: v.submittedAt,
        ...(decision === 'rejected' ? { reason: note.trim() } : {}),
      });
      onDecided(data.verification);
    } catch (err) {
      const { message, fields } = formError(err);
      setNoteError(fields.reason ?? null);
      if (!fields.reason) setError(message);
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="m-0 flex flex-col border-0 p-0">
        <legend className="p-0 text-sm font-semibold">Checklist</legend>
        {checks.map((check) => (
          <Checkbox
            key={check}
            label={check}
            checked={ticked.includes(check)}
            onChange={() => toggle(check)}
          />
        ))}
      </fieldset>
      <Input
        as="textarea"
        rows={2}
        label={`Note to ${firstName} (sent if you reject)`}
        placeholder="Say what to fix, in plain words"
        maxLength={NOTE_MAX}
        value={note}
        error={noteError}
        onChange={(e) => {
          setNote(e.target.value);
          setNoteError(null);
        }}
      />
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="dark" size="lg" disabled={!!busy} onClick={() => decide('approved')}>
          {busy === 'approved' ? 'Approving…' : 'Approve'}
          <Icon name="check" size={18} />
        </Button>
        <Button variant="outline" size="lg" disabled={!!busy} onClick={() => decide('rejected')}>
          {busy === 'rejected' ? 'Rejecting…' : 'Reject with note'}
        </Button>
        <span className="text-[13px] text-slate">Saved with your name and the time</span>
      </div>
    </div>
  );
}
