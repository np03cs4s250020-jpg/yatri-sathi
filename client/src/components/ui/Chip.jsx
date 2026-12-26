/** A filter or choice that is on or off (a real toggle button). */
export default function Chip({ on, className = '', children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={[
        'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[15px] font-semibold',
        on
          ? 'border-midnight bg-midnight text-white'
          : 'border-line-strong bg-white text-midnight hover:bg-mist',
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
