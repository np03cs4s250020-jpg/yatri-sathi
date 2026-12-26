const VARIANTS = {
  primary: 'bg-laliguras text-white hover:bg-laliguras-dark', // the one main action on a screen
  dark: 'bg-midnight text-white hover:bg-midnight-2',
  outline:
    'bg-white text-midnight shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-mist',
  festival: 'bg-marigold text-midnight hover:brightness-95',
  danger: 'bg-white text-error shadow-[inset_0_0_0_1.5px_var(--color-error)] hover:bg-error-tint',
  ghost: 'bg-transparent text-midnight hover:bg-mist',
};

const SIZES = {
  sm: 'min-h-11 px-4 text-[15px]',
  md: 'min-h-12 px-[22px] text-base',
  lg: 'min-h-14 px-7 text-[17px]',
};

/** Classes for anything that should look like a button (also used by ButtonLink). */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  block = false,
  className = '',
} = {}) {
  return [
    'inline-flex min-w-11 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap no-underline transition-[color,background-color,box-shadow,transform] duration-200 active:scale-[0.97] disabled:active:scale-100',
    'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
    VARIANTS[variant] ?? VARIANTS.primary,
    SIZES[size] ?? SIZES.md,
    block ? 'w-full' : '',
    className,
  ].join(' ');
}
