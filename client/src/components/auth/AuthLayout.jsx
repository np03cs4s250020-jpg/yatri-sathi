import { Wordmark } from '../brand/index.js';
import heroPhoto from '../../assets/photos/machhapuchhre-dawn.jpg';

/**
 * Split screen for sign-in, sign-up and the two-step page: a dark photo panel with the welcome
 * on the left (hidden on small screens) and the form on the right.
 */
export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Pinned to the screen height so the welcome stays in view while a long form scrolls. */}
      <div className="relative hidden h-screen flex-col justify-between overflow-hidden bg-midnight p-12 text-white lg:sticky lg:top-0 lg:flex">
        <img
          src={heroPhoto}
          alt="Machhapuchhre at dawn"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_22_32/0.2),rgb(11_22_32/0.85))]"
        />
        <div className="relative">
          <Wordmark size={48} dark nepali={false} />
        </div>
        <div className="relative flex flex-col gap-4">
          <span lang="ne" className="font-nepali text-[26px] font-bold text-marigold">
            स्वागत छ
          </span>
          <p className="m-0 font-display text-[60px] leading-[0.95] font-bold tracking-[-0.045em]">
            A friend at every door in Nepal
          </p>
          <span className="text-lg text-[#DDE5EA]">
            Every host and guide is checked by our team before you can book.
          </span>
        </div>
      </div>
      <main className="flex flex-col justify-center px-5 py-10 sm:px-12 xl:px-24">
        <div className="mb-8 lg:hidden">
          <Wordmark size={44} />
        </div>
        <div className="flex w-full max-w-[460px] flex-col gap-6">{children}</div>
      </main>
    </div>
  );
}
