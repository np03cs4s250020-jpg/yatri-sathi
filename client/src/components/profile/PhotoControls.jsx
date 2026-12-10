import { useRef, useState } from 'react';
import { useAuth } from '../../auth/useAuth.js';
import api from '../../lib/api.js';
import { formError } from '../../lib/errors.js';
import { PHOTO_TYPES, photoProblem } from '../../lib/profile.js';
import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';

/** "Change photo" and "Remove" under the name on the profile page (US-017). */
export default function PhotoControls() {
  const { user, setUser } = useAuth();
  const input = useRef(null);
  const [busy, setBusy] = useState(null); // 'upload' | 'remove'
  const [message, setMessage] = useState(null);

  async function run(kind, request, done) {
    setBusy(kind);
    setMessage(null);
    try {
      const { data } = await request();
      setUser(data.user);
      setMessage({ tone: 'success', text: done });
    } catch (err) {
      setMessage({ tone: 'error', text: formError(err).message });
    } finally {
      setBusy(null);
    }
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // so choosing the same file again still fires
    if (!file) return;
    const problem = photoProblem(file);
    if (problem) {
      setMessage({ tone: 'error', text: problem });
      return;
    }
    const body = new FormData();
    body.append('photo', file);
    run('upload', () => api.put('/users/me/avatar', body), 'Your new photo is saved.');
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={input}
          type="file"
          accept={PHOTO_TYPES.join(',')}
          onChange={handleFile}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="photo-input"
        />
        <Button
          variant="outline"
          size="sm"
          disabled={Boolean(busy)}
          onClick={() => input.current?.click()}
          aria-describedby="photo-hint"
        >
          {busy === 'upload' ? 'Uploading…' : user.avatarUrl ? 'Change photo' : 'Add photo'}
          <Icon name="camera" size={18} />
        </Button>
        {user.avatarUrl && (
          <Button
            variant="ghost"
            size="sm"
            disabled={Boolean(busy)}
            onClick={() =>
              run('remove', () => api.delete('/users/me/avatar'), 'Your photo is removed.')
            }
          >
            {busy === 'remove' ? 'Removing…' : 'Remove'}
          </Button>
        )}
      </div>
      <p id="photo-hint" className="m-0 text-[13px] text-slate">
        JPG, PNG or WebP, up to 5 MB.
      </p>
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
    </div>
  );
}
