import { useId } from 'react';
import SATHI_ART from './sathiArt.js';

/**
 * Sathi, the Yatri Sathi logo: a marigold doorway with the traveller (red) and the friend (topi).
 * `expression`: hello | happy | thinking | concerned | trek.
 * Decorative by default; pass `label` when the logo carries meaning on its own.
 * Stays still on payment, ID and dispute screens: pass idle={false} there.
 */
export default function Sathi({
  size = 40,
  expression = 'hello',
  label,
  idle = false,
  className = '',
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const art = (SATHI_ART[expression] ?? SATHI_ART.hello).replaceAll('__ID__', id);
  return (
    <svg
      className={['sathi flex-none', idle ? 'sathi-idle' : '', className].join(' ')}
      width={size}
      height={size}
      viewBox="0 0 56 56"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      // Static artwork generated from the design files; it contains no user content.
      dangerouslySetInnerHTML={{ __html: art }}
    />
  );
}
