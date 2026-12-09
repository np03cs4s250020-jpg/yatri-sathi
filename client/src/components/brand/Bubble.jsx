import Sathi from './Sathi.jsx';

const TONES = {
  cream: 'bg-marigold-tint text-midnight',
  white: 'bg-white text-midnight',
  dark: 'bg-midnight-2 text-white',
};

/** Sathi speaking: the logo with a speech bubble beside it. */
export default function Bubble({
  tone = 'cream',
  expression = 'hello',
  size = 44,
  live = false,
  children,
}) {
  return (
    <div className="flex items-end gap-3">
      <Sathi size={size} expression={expression} />
      <p
        className={['bubble m-0 text-[17px]', TONES[tone] ?? TONES.cream].join(' ')}
        {...(live ? { 'aria-live': 'polite' } : {})}
      >
        {children}
      </p>
    </div>
  );
}
