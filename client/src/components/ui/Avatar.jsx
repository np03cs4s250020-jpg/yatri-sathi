/**
 * A person's photo, or the first letter of their name when there is none.
 * Decorative: the name is always written next to it.
 */
const TONES = { glacier: 'bg-glacier', slate: 'bg-slate' };

export default function Avatar({ user, size = 36, tone = 'glacier', className = '' }) {
  const box = { width: size, height: size };
  if (user?.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        width={size}
        height={size}
        style={box}
        className={['flex-none rounded-full object-cover', className].join(' ')}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...box, fontSize: Math.round(size * 0.4) }}
      className={[
        'flex flex-none items-center justify-center rounded-full font-semibold text-white',
        TONES[tone] ?? TONES.glacier,
        className,
      ].join(' ')}
    >
      {user?.name?.[0]?.toUpperCase()}
    </span>
  );
}
