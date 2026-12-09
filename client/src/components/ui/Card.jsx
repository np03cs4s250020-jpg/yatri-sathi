const TONES = {
  mist: 'bg-mist rounded-card',
  white: 'bg-white rounded-card shadow-[0_18px_40px_rgb(11_22_32/0.10)]',
  outline: 'bg-white rounded-panel shadow-[inset_0_0_0_1.5px_var(--color-line)]',
  dark: 'bg-midnight text-white rounded-card',
};

export default function Card({
  as: Tag = 'section',
  tone = 'mist',
  className = '',
  children,
  ...props
}) {
  return (
    <Tag className={[TONES[tone] ?? TONES.mist, 'p-6', className].join(' ')} {...props}>
      {children}
    </Tag>
  );
}
