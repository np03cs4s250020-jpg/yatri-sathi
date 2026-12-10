import { useEffect, useRef } from 'react';
import { m, useAnimate, useReducedMotion } from 'motion/react';

/**
 * Six boxes for a one-time code. Each box is a real input with its own label, so screen readers
 * announce "Digit 1 of 6". Typing moves forward, Backspace moves back, and pasting fills every box.
 */
export default function OtpInput({
  value,
  onChange,
  length = 6,
  label = '6-digit code',
  invalid = false,
  disabled = false,
  describedBy,
  autoFocus = false,
}) {
  const refs = useRef([]);
  const [scope, animate] = useAnimate();
  const still = useReducedMotion();

  // Shake once each time the code turns out to be wrong.
  useEffect(() => {
    if (invalid && !still && scope.current) {
      animate(scope.current, { x: [0, -10, 10, -7, 7, -3, 0] }, { duration: 0.45 });
    }
  }, [invalid, still, animate, scope]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  function focus(i) {
    refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();
  }

  function setFrom(i, text) {
    const clean = text.replace(/\D/g, '');
    if (!clean) return;
    const next = (value.slice(0, i) + clean).slice(0, length);
    onChange(next);
    focus(next.length);
  }

  function handleKeyDown(i, e) {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (digits[i]) {
        onChange(value.slice(0, i) + value.slice(i + 1));
      } else if (i > 0) {
        onChange(value.slice(0, i - 1) + value.slice(i));
        focus(i - 1);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focus(i + 1);
    }
  }

  return (
    <m.div ref={scope} role="group" aria-label={label} className="flex gap-2">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          // Only the next empty box (or the last one) is reachable with Tab.
          tabIndex={i === Math.min(value.length, length - 1) ? 0 : -1}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          aria-label={`Digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(e) => setFrom(i, e.target.value)}
          onPaste={(e) => {
            e.preventDefault();
            setFrom(0, e.clipboardData.getData('text'));
          }}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onFocus={(e) => e.target.select()}
          className={[
            'h-[60px] w-12 min-w-0 flex-1 rounded-[14px] border-2 bg-white text-center font-display text-[26px] font-semibold text-midnight sm:flex-none',
            'focus:border-midnight focus:shadow-[0_0_0_4px_var(--color-marigold-tint)] focus:outline-none',
            invalid ? 'border-error' : 'border-line-strong',
          ].join(' ')}
        />
      ))}
    </m.div>
  );
}
