import { useId } from 'react';

/** A labelled text field. Pass `as="textarea"` (with `rows`) for several lines. */
export default function Input({
  as: Field = 'input',
  label,
  labelExtra,
  hint,
  error,
  id,
  className = '',
  ...props
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={['flex flex-col gap-2', className].join(' ')}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={inputId} className="font-semibold text-midnight">
          {label}
          {props.required && (
            <span className="text-error" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
        {labelExtra}
      </div>
      <Field
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={[
          'block min-h-13 w-full rounded-field border-[1.5px] bg-white px-4 text-midnight placeholder:text-slate',
          Field === 'textarea' ? 'resize-y py-3.5' : '',
          error ? 'border-error' : 'border-line',
        ].join(' ')}
        {...props}
      />
      {hint && (
        <p id={hintId} className="m-0 text-[13px] text-slate">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="m-0 flex items-center gap-1.5 text-sm font-semibold text-error"
        >
          {error}
        </p>
      )}
    </div>
  );
}
