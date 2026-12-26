import { Sathi } from '../components/brand/index.js';
import { ButtonLink } from '../components/ui/index.js';

/** The 404 page, for unknown addresses and for things that no longer exist. */
export default function NotFoundPage({
  title = 'We can’t find this page',
  text = 'The link may be old, or the page may have moved.',
}) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-5 py-20">
      <Sathi size={64} expression="concerned" />
      <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">404</span>
      <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-tight font-semibold">{title}</h1>
      <p className="m-0 text-slate">{text}</p>
      <ButtonLink to="/" variant="dark">
        Go to the homepage
      </ButtonLink>
    </main>
  );
}
