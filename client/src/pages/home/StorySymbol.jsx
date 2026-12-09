// The festival symbol that "grows" as a booking story moves on:
// jamara for Dashain, a diyo for Tihar, the sun for Chhath, the moon for Yomari Punhi.
// `growth` is 1 for done chapters, 0.6 for the current one and 0.14 for those ahead.

const JAMARA_X = [22, 31, 40, 49, 58];
const JAMARA_H = [30, 44, 36, 50, 32];

export default function StorySymbol({ kind, growth, color, lit }) {
  if (kind === 'jamara') {
    const d = JAMARA_X.map((x, k) => `M${x} 56v-${Math.round(2 + JAMARA_H[k] * growth)}`).join(' ');
    return (
      <svg aria-hidden="true" width="80" height="64" viewBox="0 0 80 64">
        <path d="M16 58h48" stroke="#3A4B57" strokeWidth="3" strokeLinecap="round" />
        <path d={d} stroke={color} strokeWidth="3.2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (kind === 'diyo') {
    return (
      <svg aria-hidden="true" width="80" height="64" viewBox="0 0 80 64">
        <path d="M40 40c-7-10 0-20 0-28c3 8 8 16 0 28z" fill="#FFD27A" opacity={lit ? 1 : 0} />
        <path d="M18 44h44q-3 14-22 14T18 44z" fill={color} />
      </svg>
    );
  }
  if (kind === 'sun') {
    const r = Math.round(8 + 20 * growth);
    return (
      <svg aria-hidden="true" width="80" height="64" viewBox="0 0 80 64">
        <path d={`M${40 - r} 52A${r} ${r} 0 0 1 ${40 + r} 52Z`} fill={color} />
        <path d="M8 52h64" stroke="#5B8FA8" strokeWidth="3" strokeLinecap="round" />
        <path d="M18 59h44" stroke="#3A4B57" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  // moon: a phase that fills up
  const rx = Math.round(20 * Math.abs(1 - 2 * growth) * 10) / 10;
  const d =
    growth >= 0.99
      ? 'M40 12a20 20 0 1 1 0 40a20 20 0 1 1 0-40z'
      : `M40 12A20 20 0 0 1 40 52A${rx} 20 0 0 ${growth < 0.5 ? 0 : 1} 40 12Z`;
  return (
    <svg aria-hidden="true" width="80" height="64" viewBox="0 0 80 64">
      <circle cx="40" cy="32" r="20" fill="#22313C" stroke="#3A4B57" strokeWidth="1.5" />
      <path d={d} fill={color} />
    </svg>
  );
}
