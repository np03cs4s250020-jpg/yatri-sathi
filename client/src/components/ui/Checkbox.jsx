import { useId } from 'react';
import Icon from './Icon.jsx';

/** A real checkbox with the design's rounded box. */
export default function Checkbox({ label, checked, onChange, className = '', ...props }) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={['flex min-h-11 cursor-pointer items-center gap-3 text-[15px]', className].join(
        ' ',
      )}
    >
      <span className="relative flex h-[22px] w-[22px] flex-none">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={onChange}
          className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-[7px] border-2 border-line-strong checked:border-midnight checked:bg-midnight"
          {...props}
        />
        <span className="pointer-events-none absolute inset-0 hidden items-center justify-center text-white peer-checked:flex">
          <Icon name="check" size={14} strokeWidth={3} />
        </span>
      </span>
      {label}
    </label>
  );
}
