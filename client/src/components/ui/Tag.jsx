import { VerifiedMark } from './Icon.jsx';

const TONES = {
  verified: 'bg-glacier-tint text-glacier-text',
  festival: 'bg-marigold-tint text-marigold-text',
  success: 'bg-success-tint text-success',
  warning: 'bg-warning-tint text-warning-text',
  error: 'bg-error-tint text-error',
  neutral: 'bg-mist text-ink-2',
  dark: 'bg-midnight text-white',
};

/** Small status pill. The verified tone shows the doorway-and-tick mark. */
export default function Tag({ tone = 'neutral', className = '', children }) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-3 py-[5px] text-[13px] font-semibold whitespace-nowrap',
        TONES[tone] ?? TONES.neutral,
        className,
      ].join(' ')}
    >
      {tone === 'verified' && <VerifiedMark size={14} />}
      {children}
    </span>
  );
}
