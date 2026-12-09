import Icon from './Icon.jsx';

const TONES = {
  error: 'bg-error-tint text-error',
  success: 'bg-success-tint text-success',
  info: 'bg-glacier-tint text-glacier-text',
  warning: 'bg-warning-tint text-warning-text',
};

/** A message box for a form or a page. Errors are announced straight away. */
export default function Alert({ tone = 'error', className = '', children }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={[
        'm-0 flex items-start gap-2 rounded-field px-4 py-3 text-[15px] font-semibold',
        TONES[tone] ?? TONES.error,
        className,
      ].join(' ')}
    >
      <Icon name={tone === 'success' ? 'check' : 'alert'} size={18} className="mt-0.5" />
      <span>{children}</span>
    </p>
  );
}
