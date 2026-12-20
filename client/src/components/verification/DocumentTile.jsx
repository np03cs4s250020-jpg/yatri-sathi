import { useId } from 'react';
import { DOCUMENT_TYPES } from '../../lib/verification.js';
import Icon from '../ui/Icon.jsx';

const TONES = {
  empty: 'border-line-strong bg-mist',
  chosen: 'border-success bg-success-tint',
  error: 'border-error bg-error-tint',
};

/**
 * One dashed upload box (front or back of the ID, or a licence). With `onChoose` it is a real
 * file input; without it, it only shows what was sent. With both `onChoose` and `sentAt`, a
 * document is already on file and is kept unless the person uploads a new one.
 */
export default function DocumentTile({ label, file, sentAt, error, optional, onChoose }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const kept = Boolean(onChoose && sentAt && !file);
  const tone = error ? 'error' : kept ? 'empty' : file || sentAt ? 'chosen' : 'empty';
  const hint = error
    ? error
    : file
      ? file.name
      : kept
        ? `Sent ${sentAt} · upload again only if our note asks`
        : sentAt
          ? `Sent ${sentAt} · visible to our team only`
          : optional
            ? 'Only if your ID has a back · JPG, PNG or PDF'
            : 'JPG, PNG or PDF, up to 10 MB';

  return (
    <div
      className={[
        'flex flex-1 flex-col items-center gap-2 rounded-[20px] border-2 border-dashed p-6 text-center',
        TONES[tone],
      ].join(' ')}
    >
      <Icon
        name={tone === 'chosen' ? 'check' : tone === 'error' ? 'alert' : kept ? 'doc' : 'upload'}
        size={28}
        className={
          tone === 'chosen' ? 'text-success' : tone === 'error' ? 'text-error' : 'text-slate'
        }
      />
      <b className="text-sm">
        {label}
        {optional && <span className="font-normal text-slate"> (optional)</span>}
      </b>
      <span id={hintId} className="text-[13px] break-words text-ink-2">
        {hint}
      </span>
      {onChoose && (
        <>
          <input
            id={id}
            type="file"
            accept={DOCUMENT_TYPES.join(',')}
            aria-describedby={hintId}
            aria-invalid={error ? true : undefined}
            className="peer sr-only"
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              e.target.value = ''; // so choosing the same file again still fires
              if (chosen) onChoose(chosen);
            }}
          />
          <label
            htmlFor={id}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-4 text-[15px] font-semibold text-midnight shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-marigold hover:bg-mist"
          >
            {file ? 'Choose another' : kept ? 'Upload again' : 'Choose file'}
            <span className="sr-only">: {label}</span>
          </label>
        </>
      )}
    </div>
  );
}
