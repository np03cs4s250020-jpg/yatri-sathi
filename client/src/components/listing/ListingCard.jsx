import { Avatar, Icon } from '../ui/index.js';
import VerifiedBadge from '../trust/VerifiedBadge.jsx';
import { duration, npr } from '../../lib/listing.js';

/** A listing as a postage-stamp card, with its host and their badge. */
export default function ListingCard({ listing: l, host }) {
  const trek = l.type === 'trek';
  return (
    <article className="flex flex-col gap-4 rounded-card bg-mist p-5 pb-6">
      <div className="stamp">
        {l.photo ? (
          <img
            src={l.photo.url}
            alt={l.photo.alt}
            className="block h-[230px] w-full object-cover"
          />
        ) : (
          <span className="flex h-[230px] items-center justify-center bg-mist text-slate">
            <Icon name="camera" size={32} />
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Avatar user={host} size={40} />
        <b className="min-w-0 flex-1 leading-tight">{host.name}</b>
        <VerifiedBadge badge={host.badge} />
      </div>
      <h3 className="m-0 text-[23px] leading-tight font-semibold">{l.title}</h3>
      <span className="text-sm text-slate">
        {[duration(l), `up to ${l.capacity}`, `${l.area}, ${l.city}`].filter(Boolean).join(' · ')}
      </span>
      <div className="mt-auto flex items-baseline justify-between gap-3 border-t border-line pt-3.5">
        <span>
          <b className="text-lg">{npr(l.price)}</b>{' '}
          <span className="text-sm text-slate">{trek ? 'per day' : 'per person'}</span>
        </span>
        {l.rating.count > 0 && (
          <span className="text-sm font-semibold">
            <span className="sr-only">Rated </span>
            {l.rating.average.toFixed(1)} · {l.rating.count}
            <span className="sr-only"> reviews</span>
          </span>
        )}
      </div>
    </article>
  );
}
