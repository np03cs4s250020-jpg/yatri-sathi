import { Link } from 'react-router-dom';
import Sathi from './Sathi.jsx';

/** Logo + "Yatri Sathi" + यात्री साथी, linking home. */
export default function Wordmark({ size = 44, dark = false, nepali = true, sub, to = '/' }) {
  return (
    <Link
      to={to}
      className={[
        'inline-flex min-h-11 items-center gap-3 no-underline',
        dark ? 'text-white' : 'text-midnight',
      ].join(' ')}
    >
      <Sathi size={size} idle />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[21px] font-bold tracking-[-0.02em]">Yatri Sathi</span>
        {sub ? (
          <span className="mt-1 text-[13px] font-semibold text-marigold">{sub}</span>
        ) : (
          nepali && (
            <span
              lang="ne"
              className={[
                'mt-[3px] font-nepali text-[13px] font-medium',
                dark ? 'text-marigold' : 'text-ink-2',
              ].join(' ')}
            >
              यात्री साथी
            </span>
          )
        )}
      </span>
    </Link>
  );
}
