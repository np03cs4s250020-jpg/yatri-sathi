import { Link } from 'react-router-dom';
import { Sathi } from '../brand/index.js';

const COLUMNS = [
  {
    heading: 'Explore',
    links: [
      ['Festivals', '/#calendar'],
      ['Experiences', '/#ways'],
      ['Treks', '/#ways'],
    ],
  },
  {
    heading: 'Trust',
    links: [
      ['How we verify', '/#trust'],
      ['Payments', '/#trust'],
    ],
  },
  {
    heading: 'Hosts',
    links: [
      ['Become a host', '/register?role=host'],
      ['Guides', '/register?role=guide'],
    ],
  },
];

export default function SiteFooter() {
  return (
    <footer className="bg-midnight text-white">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-8 px-5 pt-16 pb-9 sm:px-10">
        <div className="flex flex-wrap items-start justify-between gap-8">
          <div className="flex items-center gap-4">
            <Sathi size={56} idle />
            <span className="flex flex-col gap-1">
              <span className="font-display text-[26px] font-bold tracking-[-0.02em]">
                Yatri Sathi
              </span>
              <span className="text-marigold">
                <span lang="ne" className="font-nepali font-medium">
                  यात्री साथी
                </span>{' '}
                · a friend for the traveller
              </span>
            </span>
          </div>
          <div className="flex flex-wrap gap-16">
            {COLUMNS.map((col) => (
              <nav key={col.heading} aria-label={col.heading} className="flex flex-col gap-2">
                <b>{col.heading}</b>
                {col.links.map(([label, to]) => (
                  <Link
                    key={label}
                    to={to}
                    className="text-line-strong no-underline hover:text-white"
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
        </div>
        <p className="m-0 border-t border-white/15 pt-5 text-[13px] text-on-dark-muted">
          Temporary photos from Wikimedia Commons (CC BY-SA): Bijay Chaurasia, Krish Dulal,
          Draavyam, Sunny Shrestha, Raunak Maskay.
        </p>
      </div>
    </footer>
  );
}
