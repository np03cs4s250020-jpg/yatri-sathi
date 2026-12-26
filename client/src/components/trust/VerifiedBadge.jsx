import { useId, useState } from 'react';
import { monthYear } from '../../lib/verification.js';
import Tag from '../ui/Tag.jsx';

function wording(badge) {
  if (badge.kind === 'guide') {
    const until = monthYear(badge.validUntil);
    return {
      label: `Licence verified · valid to ${until}`,
      why: `Our team checked this guide’s government ID and trekking licence. The licence is valid to ${until}.`,
    };
  }
  return { label: 'Verified host', why: 'Our team checked this host’s government ID.' };
}

/**
 * The blue verified badge (US-024). `badge` comes from the API and is null for anyone who is not
 * verified, so nothing shows. The explanation opens on hover, focus or tap; Escape closes it.
 */
export default function VerifiedBadge({ badge, className = '' }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  if (!badge) return null;
  const { label, why } = wording(badge);

  return (
    <span
      className={['relative inline-flex', className].join(' ')}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-describedby={tipId}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        className="inline-flex min-h-11 cursor-help items-center rounded-full border-0 bg-transparent p-0"
      >
        <Tag tone="verified">{label}</Tag>
      </button>
      <span
        role="tooltip"
        id={tipId}
        hidden={!open}
        className="absolute top-full left-0 z-20 w-64 max-w-[80vw] rounded-2xl bg-midnight px-4 py-3 text-sm text-white shadow-[0_18px_40px_rgb(11_22_32/0.14)]"
      >
        {why}
      </span>
    </span>
  );
}
