const VARIANTS = {
  verified: 'bg-blue text-white',
  festival: 'bg-marigold-light text-ink',
  neutral: 'bg-line text-ink',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  error: 'bg-error/10 text-error',
};

export default function Badge({ variant = 'neutral', className = '', children }) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-medium',
        VARIANTS[variant] ?? VARIANTS.neutral,
        className,
      ].join(' ')}
    >
      {variant === 'verified' && <span aria-hidden="true">✓</span>}
      {children}
    </span>
  );
}
