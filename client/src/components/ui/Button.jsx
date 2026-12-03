const VARIANTS = {
  primary: 'bg-crimson text-white hover:bg-crimson-dark',
  secondary: 'border border-blue bg-white text-blue hover:bg-blue/5',
  festival: 'bg-marigold text-ink hover:brightness-95',
  ghost: 'bg-transparent text-ink hover:bg-ink/5',
};

const SIZES = {
  md: 'min-h-11 px-5 text-base',
  lg: 'min-h-12 px-6 text-lg',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={[
        'inline-flex min-w-11 items-center justify-center gap-2 rounded-lg font-semibold transition',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTS[variant] ?? VARIANTS.primary,
        SIZES[size] ?? SIZES.md,
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
