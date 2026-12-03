export default function Card({ as: Tag = 'section', className = '', children, ...props }) {
  return (
    <Tag
      className={['rounded-2xl border border-line bg-white p-6 shadow-sm', className].join(' ')}
      {...props}
    >
      {children}
    </Tag>
  );
}
