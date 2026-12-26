import { useState } from 'react';
import api from '../../lib/api.js';
import { formError } from '../../lib/errors.js';
import { Alert, Button, Icon, Modal, Tag } from '../ui/index.js';

/**
 * One private document. Opening it asks the API for a new link each time, because every link
 * stops working after 5 minutes.
 */
export default function DocumentCard({ personId, kind, type, label }) {
  const [url, setUrl] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function show() {
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.get(`/admin/verifications/${personId}/documents/${kind}`);
      setUrl(data.url);
      setOpen(true);
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    setUrl(null); // nothing private stays on the page
    setError(null);
  }

  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl bg-mist p-4">
      <Tag className="bg-white">
        <Icon name="lock" size={14} />
        Private
      </Tag>
      <span className="flex items-center gap-2 text-sm font-semibold">
        <Icon name="doc" size={20} className="text-slate" />
        {label}
      </span>
      <Button
        variant="outline"
        size="sm"
        aria-label={`Open ${label}`}
        onClick={show}
        disabled={busy}
      >
        {busy ? 'Opening…' : 'Open'}
      </Button>
      {error && !open && <Alert>{error}</Alert>}

      <Modal open={open} onClose={close} title={label} wide>
        <div className="flex flex-col gap-4">
          {error && <Alert>{error}</Alert>}
          {url && type === 'image' && !error && (
            <img
              src={url}
              alt={label}
              className="max-h-[70vh] w-full rounded-2xl bg-mist object-contain"
              onError={() =>
                setError('This document could not be shown. Close it and open it again.')
              }
            />
          )}
          {url && !error && (
            <a href={url} target="_blank" rel="noreferrer" className="link self-start">
              {type === 'pdf' ? 'Open the PDF in a new tab' : 'Open full size in a new tab'}
            </a>
          )}
          <span className="text-sm text-slate">This link stops working after 5 minutes.</span>
        </div>
      </Modal>
    </div>
  );
}
