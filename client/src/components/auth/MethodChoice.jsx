/** A radio option card from the design (cream when chosen). Uses a real radio input. */
export default function MethodChoice({ name, value, checked, onChange, title, hint, art }) {
  return (
    <label
      className={[
        'flex min-h-11 cursor-pointer items-center gap-3.5 rounded-[18px] px-4 py-2.5 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-marigold has-focus-visible:outline-solid',
        checked ? 'border-2 border-midnight bg-marigold-tint' : 'border-2 border-line bg-white',
      ].join(' ')}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      {art ?? (
        <span
          aria-hidden="true"
          className={[
            'flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full border-2',
            checked ? 'border-midnight' : 'border-line-strong',
          ].join(' ')}
        >
          {checked && <span className="h-2.5 w-2.5 rounded-full bg-midnight" />}
        </span>
      )}
      <span className="flex flex-col text-left leading-[1.3]">
        <b>{title}</b>
        {hint && <span className="text-[13px] text-slate">{hint}</span>}
      </span>
    </label>
  );
}
