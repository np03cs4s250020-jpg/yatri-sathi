import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bubble, Sathi } from '../components/brand/index.js';
import SiteFooter from '../components/layout/SiteFooter.jsx';
import SiteHeader from '../components/layout/SiteHeader.jsx';
import { ButtonLink, Icon } from '../components/ui/index.js';
import heroPhoto from '../assets/photos/machhapuchhre-dawn.jpg';
import tikaPhoto from '../assets/photos/dashain-tika.jpg';
import potterPhoto from '../assets/photos/potter.jpg';
import trekPhoto from '../assets/photos/trekkers.jpg';
import yomariPhoto from '../assets/photos/yomari.jpg';
import { FESTIVAL_STORIES, JOURNEY, MONTHS } from './home/homeContent.js';
import StorySymbol from './home/StorySymbol.jsx';

const H2 = 'm-0 text-[clamp(40px,5vw,64px)] leading-none font-semibold tracking-[-0.035em]';

/** One stop on Sathi's trail: the dotted line with a Devanagari number, then the content. */
function TrailStop({ id, number, label, tone = 'white', marker = 'dark', last = false, children }) {
  const bg = { white: 'bg-white', mist: 'bg-mist', dark: 'bg-midnight text-white' }[tone];
  const dot = {
    dark: 'bg-midnight text-marigold',
    gold: 'bg-marigold text-midnight',
    red: 'bg-laliguras text-white',
  }[marker];
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={[bg, 'scroll-mt-4'].join(' ')}>
      <div className="mx-auto grid max-w-[1360px] grid-cols-[clamp(40px,8vw,112px)_minmax(0,1fr)] gap-x-[clamp(12px,3vw,40px)] px-5 sm:px-10">
        <div aria-hidden="true" className="relative">
          <span
            className={[
              'absolute left-1/2 top-0 border-l-[3px] border-dotted border-marigold',
              last ? 'h-[146px]' : 'bottom-0',
            ].join(' ')}
          />
          <span
            className={[
              'absolute left-1/2 top-[88px] -ml-[22px] flex h-11 w-11 items-center justify-center rounded-full font-nepali text-[22px] font-bold sm:top-[120px] sm:-ml-[26px] sm:h-[52px] sm:w-[52px] sm:text-2xl',
              dot,
            ].join(' ')}
          >
            {number ?? <Icon name="home" size={22} strokeWidth={2.4} />}
          </span>
        </div>
        <div className="flex flex-col gap-11 pt-[88px] pb-24 sm:pt-[120px] sm:pb-[130px]">
          {label}
          {children}
        </div>
      </div>
    </section>
  );
}

function Hero({ onSearch }) {
  const [arriving, setArriving] = useState('2026-12-18');
  const [leaving, setLeaving] = useState('2027-01-03');

  function submit(e) {
    e.preventDefault();
    onSearch(arriving);
  }

  const field =
    'flex min-w-[150px] flex-col px-[22px] py-1 text-xs font-semibold tracking-[0.04em] text-slate';
  const input =
    'min-h-7 border-0 bg-transparent p-0 font-sans text-[17px] font-medium tracking-normal text-midnight';

  return (
    // Fills the first screen exactly (taller only if the content needs it, e.g. on phones), so the
    // headline, dates, journey trail and Sathi are all visible before scrolling.
    <section className="relative flex min-h-svh flex-col overflow-hidden bg-[#E9C7A6]">
      <img
        src={heroPhoto}
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-[center_70%]"
      />
      <div className="relative mx-auto flex w-full max-w-[1360px] flex-col gap-7 px-5 pt-[clamp(120px,18vh,172px)] sm:px-10">
        <h1 className="m-0 max-w-[9.5em] text-[length:clamp(56px,min(9.4vw,15vh),140px)] leading-[0.9] font-bold tracking-[-0.045em] text-balance">
          Nepal, with a friend.
        </h1>
        <p className="m-0 max-w-[36em] text-[21px] leading-[1.45] text-[#1B2A35]">
          Festivals with families. Crafts with locals. Treks with licensed guides.
        </p>
        <form
          onSubmit={submit}
          aria-label="Your travel dates"
          className="flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-[28px] bg-white p-2 shadow-[0_20px_50px_-20px_rgb(11_22_32/0.45)] sm:rounded-full"
        >
          <label className={field}>
            Arriving
            <input
              type="date"
              value={arriving}
              onChange={(e) => {
                setArriving(e.target.value);
                // Keep the trip the right way round.
                if (leaving < e.target.value) setLeaving(e.target.value);
              }}
              className={input}
            />
          </label>
          <span aria-hidden="true" className="hidden h-9 w-px bg-line sm:block" />
          <label className={field}>
            Leaving
            <input
              type="date"
              value={leaving}
              min={arriving}
              onChange={(e) => setLeaving(e.target.value)}
              className={input}
            />
          </label>
          <button
            type="submit"
            className="min-h-14 cursor-pointer rounded-full border-0 bg-laliguras px-7 text-[17px] font-semibold text-white hover:bg-laliguras-dark"
          >
            See what’s on
          </button>
        </form>
      </div>

      <div className="relative mt-auto h-[260px] shrink-0">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 260"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          <path
            d="M0 236 L432 168 L720 140 L979 84 L1238 128 L1440 190"
            fill="none"
            stroke="#FFB224"
            strokeWidth="2.5"
            strokeDasharray="1 9"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <ol
          aria-label="A sample journey, 18 December to 3 January"
          className="m-0 hidden list-none p-0 md:block"
        >
          {JOURNEY.map((stop) => (
            <li key={stop.title}>
              <span
                aria-hidden="true"
                className={[
                  'absolute rounded-full',
                  stop.highlight
                    ? '-mt-2.5 -ml-2.5 h-5 w-5 bg-marigold shadow-[0_0_0_8px_rgb(255_178_36/0.25)]'
                    : '-mt-1.5 -ml-1.5 h-3 w-3 bg-white',
                ].join(' ')}
                style={{ left: stop.left, top: stop.top }}
              />
              <span
                className="absolute text-sm leading-[1.35] text-white"
                style={{ left: `calc(${stop.left} - 8px)`, top: stop.labelTop }}
              >
                <span className={stop.highlight ? 'text-marigold' : 'text-line-strong'}>
                  {stop.date}
                </span>
                <br />
                <b className="font-semibold">{stop.title}</b>
              </span>
            </li>
          ))}
        </ol>
        <div className="absolute bottom-9 left-5 flex max-w-[min(380px,calc(100%-40px))] items-end gap-3 sm:left-10">
          <Sathi size={56} idle />
          <p className="bubble m-0 bg-white text-base leading-[1.45] text-midnight">
            <b>Namaste, I’m Sathi.</b> Your friend for this trip. Scroll down and I’ll show you
            around.
          </p>
        </div>
      </div>
    </section>
  );
}

function NameStop() {
  const word = 'font-nepali text-[clamp(64px,9vw,128px)] leading-none font-bold';
  const sign = 'font-display text-[clamp(48px,6vw,88px)] leading-[1.3] font-medium text-marigold';
  return (
    <TrailStop id="name" number="१" label={<Bubble>First, my name. It’s two Nepali words.</Bubble>}>
      <h2
        id="name-h"
        className="m-0 flex flex-wrap items-start gap-[clamp(16px,3vw,40px)] font-normal"
      >
        <span className="flex flex-col">
          <span lang="ne" className={word}>
            यात्री
          </span>
          <span className="mt-2 font-sans text-lg tracking-normal text-slate">
            <b className="text-midnight">yatri</b> · traveller
          </span>
        </span>
        <span aria-hidden="true" className={sign}>
          +
        </span>
        <span className="flex flex-col">
          <span lang="ne" className={[word, 'text-laliguras'].join(' ')}>
            साथी
          </span>
          <span className="mt-2 font-sans text-lg tracking-normal text-slate">
            <b className="text-midnight">sathi</b> · friend, companion
          </span>
        </span>
        <span aria-hidden="true" className={sign}>
          =
        </span>
        <span className="max-w-[7em] pt-3.5 font-display text-[clamp(36px,4.4vw,60px)] leading-[1.02] font-semibold tracking-[-0.035em]">
          a friend for the traveller.
        </span>
      </h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-12 border-t border-line pt-10">
        {[
          [
            'The problem',
            'Most visitors see Nepal’s temples and peaks, but never step inside a Nepali home.',
          ],
          [
            'What I do',
            'I introduce you to verified local families, cultural hosts and licensed trekking guides.',
          ],
          [
            'How I’m different',
            'I start from the calendar. I match your dates to what Nepal is celebrating, and who’s celebrating it.',
          ],
        ].map(([title, text]) => (
          <div key={title} className="flex flex-col gap-2.5">
            <span className="font-display text-[22px] font-semibold tracking-[-0.02em]">
              {title}
            </span>
            <span className="text-slate">{text}</span>
          </div>
        ))}
      </div>
    </TrailStop>
  );
}

const WAYS = [
  {
    photo: tikaPhoto,
    alt: 'An elder giving Dashain tika',
    rotate: '-3deg',
    ne: 'पर्व',
    en: 'Festivals',
    title: 'Celebrate with a family',
    text: 'Be there for the days that matter: tika from the elders at Dashain, lamps at Tihar, dawn at the river for Chhath.',
    link: ['See festivals', '/#calendar'],
  },
  {
    photo: potterPhoto,
    alt: 'A potter at his wheel',
    rotate: '2deg',
    ne: 'अनुभव',
    en: 'Experiences',
    title: 'Learn from a cultural host',
    text: 'A few hours with someone who knows a craft or a kitchen: pottery in Bhaktapur, dhido in a Thakali home.',
    link: ['Become a host', '/register?role=host'],
  },
  {
    photo: trekPhoto,
    alt: 'Trekkers crossing snow below the peaks',
    rotate: '-1.5deg',
    ne: 'पदयात्रा',
    en: 'Treks',
    title: 'Walk with a licensed guide',
    text: 'Guides from the valleys you’ll walk through. We check every licence by hand before they can list a trek.',
    link: ['Guide with us', '/register?role=guide'],
  },
];

function WaysStop() {
  return (
    <TrailStop
      id="ways"
      number="२"
      tone="mist"
      label={<Bubble tone="white">There are three ways I can introduce you.</Bubble>}
    >
      <h2 id="ways-h" className={[H2, 'max-w-[12em]'].join(' ')}>
        Join a festival, learn from a host, or walk with a guide.
      </h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-10">
        {WAYS.map((way) => (
          <article key={way.en} className="flex flex-col gap-[18px]">
            <div className="stamp w-[210px]" style={{ transform: `rotate(${way.rotate})` }}>
              <img
                src={way.photo}
                alt={way.alt}
                className="block h-[230px] w-[190px] object-cover"
              />
            </div>
            <span className="font-nepali text-[22px] leading-none font-bold text-laliguras">
              <span lang="ne">{way.ne}</span> · {way.en}
            </span>
            <h3 className="m-0 text-[30px] leading-[1.05] font-semibold tracking-[-0.025em]">
              {way.title}
            </h3>
            <p className="m-0 text-slate">{way.text}</p>
            <Link
              to={way.link[1]}
              className="link flex min-h-11 w-fit items-center gap-2 transition-[gap] hover:gap-3"
            >
              {way.link[0]}
              <Icon name="arrow" size={18} />
            </Link>
          </article>
        ))}
      </div>
    </TrailStop>
  );
}

function CalendarStop({ month, setMonth }) {
  const m = MONTHS[month];
  return (
    <TrailStop
      id="calendar"
      number="३"
      label={<Bubble>Tell me when you’re coming. I’ll tell you what Nepal is celebrating.</Bubble>}
    >
      <div className="flex flex-wrap items-end justify-between gap-8">
        <h2 id="calendar-h" className={[H2, 'max-w-[11em]'].join(' ')}>
          Your dates, Nepal’s calendar.
        </h2>
        <p className="m-0 max-w-[24em] text-slate">
          Festivals follow the moon, so they move every year. Pick a month to try it.
        </p>
      </div>
      <div role="group" aria-label="Pick a month" className="flex flex-wrap gap-2">
        {Object.entries(MONTHS).map(([key, item]) => {
          const on = key === month;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => setMonth(key)}
              className={[
                'flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-[1.5px] px-5 font-semibold',
                on
                  ? 'border-midnight bg-midnight text-white'
                  : 'border-line-strong bg-white text-midnight',
              ].join(' ')}
            >
              {item.en}
              <span lang="ne" className="font-nepali font-medium opacity-75">
                {item.ne}
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] items-start gap-6">
        <ol aria-live="polite" className="m-0 flex list-none flex-col p-0">
          {m.list.map((f) => (
            <li
              key={f.name}
              className="grid grid-cols-[96px_1fr] gap-5 border-t border-line py-[22px]"
            >
              <span className="font-display text-[22px] font-semibold tracking-[-0.02em] text-laliguras">
                {f.when}
              </span>
              <span className="flex flex-col gap-1">
                <b className="font-display text-2xl font-semibold tracking-[-0.02em]">{f.name}</b>
                <span className="text-[15px] text-slate">{f.who}</span>
                <span>{f.line}</span>
              </span>
            </li>
          ))}
        </ol>
        <aside className="flex flex-col gap-3.5 rounded-card bg-midnight p-7 text-white">
          <span className="flex items-center gap-2.5">
            <Sathi size={32} />
            <b>Sathi’s tip for {m.name}</b>
          </span>
          <p className="m-0 text-[19px] leading-normal text-[#E6ECEF]">{m.tip}</p>
        </aside>
      </div>
    </TrailStop>
  );
}

function StoryStop() {
  const [fest, setFest] = useState('dashain');
  const [step, setStep] = useState(1);
  const f = FESTIVAL_STORIES[fest];
  const current = Math.min(step, f.chapters.length - 1);

  return (
    <TrailStop
      id="story"
      number="४"
      tone="dark"
      marker="gold"
      label={<Bubble tone="dark">Booking with me feels like the festival itself. Try it.</Bubble>}
    >
      <div className="flex flex-wrap items-end justify-between gap-8">
        <h2 id="story-h" className={[H2, 'max-w-[11em]'].join(' ')}>
          Every booking is a story.
        </h2>
        <p className="m-0 max-w-[26em] text-on-dark-muted">
          Each step follows the festival’s own days, and its symbol grows as you go: jamara for
          Dashain, lamps for Tihar, the sun for Chhath, the moon for Yomari Punhi.
        </p>
      </div>
      <div role="group" aria-label="Choose a festival" className="flex flex-wrap gap-2">
        {Object.entries(FESTIVAL_STORIES).map(([key, item]) => {
          const on = key === fest;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setFest(key);
                setStep(1);
              }}
              className={[
                'min-h-12 cursor-pointer rounded-full border-[1.5px] px-[22px] font-semibold',
                on
                  ? 'border-white bg-white text-midnight'
                  : 'border-[#3A4B57] bg-transparent text-white',
              ].join(' ')}
            >
              {item.name}
            </button>
          );
        })}
      </div>
      <ol
        aria-label={`${f.name} booking story`}
        className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(170px,100%),1fr))] gap-3 p-0"
      >
        {f.chapters.map(([day, action], i) => {
          const growth = i < current ? 1 : i === current ? 0.6 : 0.14;
          const on = i <= current;
          return (
            <li key={day} className="flex">
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={i === current ? 'step' : undefined}
                className="flex min-h-11 flex-1 cursor-pointer flex-col gap-2.5 rounded-[24px] border-[1.5px] px-[18px] py-5 text-left text-white"
                style={{
                  background: i === current ? '#1C2C38' : 'transparent',
                  borderColor: i === current ? f.accent : '#22313C',
                }}
              >
                <StorySymbol
                  kind={f.kind}
                  growth={growth}
                  color={on ? f.accent : '#3A4B57'}
                  lit={on}
                />
                <span
                  className="text-[13px] font-semibold"
                  style={{ color: on ? f.accent : '#7D8B96' }}
                >
                  {day}
                </span>
                <span className="text-[17px] leading-tight font-semibold">{action}</span>
                <span className="text-[13px] text-on-dark-muted">
                  {i < current ? 'Done' : i === current ? 'You are here' : `Chapter ${i + 1}`}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </TrailStop>
  );
}

const TRUST = [
  [
    'shield',
    'Hosts are checked',
    'Our team reviews every ID and guide licence before a listing goes live.',
  ],
  [
    'chat',
    'You chat first',
    'Ask your host anything before you book: food, stairs, children, timing.',
  ],
  [
    'lock',
    'Payment is held',
    'You pay with eSewa. We hold it until after the experience, then pay your host.',
  ],
  ['pin', 'Address unlocks', 'You see the area first. The exact address appears once you’ve paid.'],
];

function TrustStop() {
  return (
    <TrailStop
      id="trust"
      number="५"
      label={
        <Bubble>A good friend only introduces you to people they trust. Here’s how I do it.</Bubble>
      }
    >
      <h2 id="trust-h" className={[H2, 'max-w-[12em]'].join(' ')}>
        Safe for you, fair for your host.
      </h2>
      <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-y-8 p-0">
        {TRUST.map(([icon, title, text], i) => (
          <li key={title} className="flex flex-col gap-3 pr-7">
            <span className="flex items-center gap-2.5">
              <span
                className={[
                  'flex h-11 w-11 items-center justify-center rounded-full',
                  i === TRUST.length - 1 ? 'bg-marigold-tint' : 'bg-mist',
                ].join(' ')}
              >
                <Icon name={icon} size={22} strokeWidth={2} />
              </span>
              {i < TRUST.length - 1 && (
                <span
                  aria-hidden="true"
                  className="flex-1 border-t-2 border-dotted border-line-strong"
                />
              )}
            </span>
            <b className="font-display text-[22px] font-semibold tracking-[-0.02em]">{title}</b>
            <span className="text-slate">{text}</span>
          </li>
        ))}
      </ol>
    </TrailStop>
  );
}

function MemoriesStop() {
  return (
    <TrailStop id="memories" number="६" tone="mist">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(400px,100%),1fr))] items-center gap-14">
        <div className="flex flex-col gap-8">
          <Bubble tone="white">And when you’re home, I keep the memories.</Bubble>
          <h2 id="memories-h" className={[H2, 'max-w-[10em]'].join(' ')}>
            Your trip, kept as a story.
          </h2>
          <p className="m-0 max-w-[28em] text-slate">
            After each experience, write what happened, add your photos, and review your host. Keep
            it private, or share it to help the next traveller.
          </p>
        </div>
        <article className="grid grid-cols-[auto_1fr] items-start gap-6 rounded-card bg-white p-7 shadow-[0_30px_60px_-36px_rgb(11_22_32/0.35)] max-sm:grid-cols-1">
          <div className="stamp w-[150px] -rotate-[4deg]">
            <img
              src={yomariPhoto}
              alt="Yomari on a brass plate"
              className="block h-40 w-[130px] object-cover"
            />
          </div>
          <div className="flex flex-col gap-2.5">
            <span className="text-[13px] font-semibold text-slate">MEMORY · 23 DEC · KIRTIPUR</span>
            <b className="font-display text-2xl leading-[1.15] font-semibold tracking-[-0.02em]">
              My yomari looked like a fish. Aama said that’s lucky.
            </b>
            <span className="text-[15px] text-slate">Sample memory from a traveller’s journal</span>
            <span className="mt-1 flex flex-wrap gap-2">
              <span className="rounded-full bg-mist px-3 py-1 text-[13px] font-semibold">
                Yomari Punhi
              </span>
              <span className="rounded-full bg-mist px-3 py-1 text-[13px] font-semibold">
                Authenticity 5 / 5
              </span>
            </span>
          </div>
        </article>
      </div>
    </TrailStop>
  );
}

function HostStop() {
  return (
    <TrailStop
      id="host"
      marker="red"
      last
      label={<Bubble>Are you from Nepal? Then you could be someone’s sathi.</Bubble>}
    >
      <h2 id="host-h" className={[H2, 'max-w-[13em]'].join(' ')}>
        Share your festival, your kitchen or your trail.
      </h2>
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/register?role=host" size="lg">
          Become a host
        </ButtonLink>
        <ButtonLink
          to="/register?role=guide"
          size="lg"
          variant="outline"
          className="shadow-[inset_0_0_0_1.5px_var(--color-midnight)]"
        >
          I’m a licensed guide
        </ButtonLink>
      </div>
    </TrailStop>
  );
}

function monthKeyFor(isoDate) {
  const n = Number(isoDate?.slice(5, 7));
  return Object.keys(MONTHS).find((k) => MONTHS[k].number === n);
}

export default function HomePage() {
  const [month, setMonth] = useState('dec');

  function showDates(arriving) {
    const key = monthKeyFor(arriving);
    if (key) setMonth(key);
    document.getElementById('calendar')?.scrollIntoView?.({ behavior: 'smooth' });
  }

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* The header floats over the hero photo; it stays outside <main> as the page banner. */}
      <SiteHeader overlay />
      <main className="text-[17px] leading-[1.6]">
        <Hero onSearch={showDates} />
        <NameStop />
        <WaysStop />
        <CalendarStop month={month} setMonth={setMonth} />
        <StoryStop />
        <TrustStop />
        <MemoriesStop />
        <HostStop />
      </main>
      <SiteFooter />
    </div>
  );
}
