import { useEffect, useId, useRef } from 'react';
import Icon from './Icon.jsx';

/**
 * Accessible modal built on the native <dialog> element:
 * focus is trapped inside, Escape closes it, and focus returns to the opener.
 */
export default function Modal({ open, onClose, title, wide = false, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      className={[
        'm-auto rounded-card bg-white p-0 text-midnight shadow-[0_18px_40px_rgb(11_22_32/0.14)] backdrop:bg-midnight/55',
        wide ? 'w-[min(60rem,calc(100%-2rem))]' : 'w-[min(32rem,calc(100%-2rem))]',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-4 px-7 pt-6">
        <h2 id={titleId} className="m-0 text-[26px] leading-tight font-semibold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-2 inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full text-slate hover:bg-mist"
        >
          <Icon name="x" size={20} />
        </button>
      </div>
      <div className="px-7 pt-3 pb-7">{children}</div>
    </dialog>
  );
}
