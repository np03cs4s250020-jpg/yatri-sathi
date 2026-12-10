import { useRef, useState } from 'react';
import {
  AnimatePresence,
  m,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { Link } from 'react-router-dom';
import { Bubble, Sathi } from '../components/brand/index.js';
import SiteFooter from '../components/layout/SiteFooter.jsx';
import SiteHeader from '../components/layout/SiteHeader.jsx';
import {
  EASE,
  SOFT_SPRING,
  SPRING,
  Reveal,
  Stagger,
  VIEWPORT,
} from '../components/motion/index.js';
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
          <m.span
            className={[
              'absolute left-1/2 top-0 origin-top border-l-[3px] border-dotted border-marigold',
              last ? 'h-[146px]' : 'bottom-0',
            ].join(' ')}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 1.1, ease: EASE }}
          />
          <m.span
            initial={{ scale: 0, rotate: -30 }}
            whileInView={{ scale: 1, rotate: 0 }}
            viewport={VIEWPORT}
            transition={{ ...SPRING, delay: 0.15 }}
            className={[
              'absolute left-1/2 top-[88px] -ml-[22px] flex h-11 w-11 items-center justify-center rounded-full font-nepali text-[22px] font-bold sm:top-[120px] sm:-ml-[26px] sm:h-[52px] sm:w-[52px] sm:text-2xl',
              dot,
            ].join(' ')}
          >
            {number ?? <Icon name="home" size={22} strokeWidth={2.4} />}
          </m.span>
        </div>
        <Stagger
          gap={0.12}
          delay={0.2}
          className="flex flex-col gap-11 pt-[88px] pb-24 sm:pt-[120px] sm:pb-[130px]"
        >
          {label}
          {children}
        </Stagger>
      </div>
    </section>
  );
}

const HEADLINE = ['Nepal,', 'with', 'a', 'friend.'];
// The journey line is drawn from left to right; each stop appears as the line reaches it.
const LINE_START = 0.7;
const LINE_TIME = 1.6;
const stopDelay = (left) => LINE_START + (parseFloat(left) / 100) * LINE_TIME;

function Hero({ onSearch }) {
  const ref = useRef(null);
  // The photo drifts a little slower than the page as you scroll away from it.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const photoY = useTransform(scrollYProgress, [0, 1], ['0%', '12%']);
  const still = useReducedMotion();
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
    <section ref={ref} className="relative flex min-h-svh flex-col overflow-hidden bg-[#E9C7A6]">
      <m.img
        src={heroPhoto}
        alt=""
        style={{ y: photoY }}
        initial={{ scale: 1.08 }}
        animate={{ scale: 1 }}
        transition={{ duration: 2.4, ease: EASE }}
        className="absolute inset-0 h-full w-full object-cover object-[center_70%]"
      />
      <div className="relative mx-auto flex w-full max-w-[1360px] flex-col gap-7 px-5 pt-[clamp(120px,18vh,172px)] sm:px-10">
        <h1 className="m-0 max-w-[9.5em] text-[length:clamp(56px,min(9.4vw,15vh),140px)] leading-[0.9] font-bold tracking-[-0.045em] text-balance">
          {/* Read as one sentence; the words below are only for the animation. */}
          <span className="sr-only">{HEADLINE.join(' ')}</span>
          <span aria-hidden="true">
            {HEADLINE.map((word, i) => (
              <m.span
                key={word}
                className="mr-[0.22em] inline-block last:mr-0"
                initial={{ opacity: 0, y: '0.45em' }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: EASE, delay: 0.1 + i * 0.09 }}
              >
                {word}
              </m.span>
            ))}
          </span>
        </h1>
        <Reveal
          as="p"
          onMount
          delay={0.5}
          y={16}
          className="m-0 max-w-[36em] text-[21px] leading-[1.45] text-[#1B2A35]"
        >
          Festivals with families. Crafts with locals. Treks with licensed guides.
        </Reveal>
        <m.form
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, ease: EASE, delay: 0.62 }}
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
            className="min-h-14 cursor-pointer rounded-full border-0 bg-laliguras px-7 text-[17px] font-semibold text-white transition-[background-color,transform] hover:bg-laliguras-dark active:scale-[0.97]"
          >
            See what’s on
          </button>
        </m.form>
      </div>

      <div className="relative mt-auto h-[260px] shrink-0">
        <m.svg
          aria-hidden="true"
          viewBox="0 0 1440 260"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)' }}
          transition={{ duration: LINE_TIME, ease: 'easeInOut', delay: LINE_START }}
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
        </m.svg>
        <ol
          aria-label="A sample journey, 18 December to 3 January"
          className="m-0 hidden list-none p-0 md:block"
        >
          {JOURNEY.map((stop) => (
            <li key={stop.title}>
              <m.span
                aria-hidden="true"
                className={[
                  'absolute rounded-full',
                  stop.highlight
                    ? [
                        '-mt-2.5 -ml-2.5 h-5 w-5 bg-marigold',
                        still ? 'shadow-[0_0_0_8px_rgb(255_178_36/0.25)]' : '',
                      ].join(' ')
                    : '-mt-1.5 -ml-1.5 h-3 w-3 bg-white',
                ].join(' ')}
                style={{ left: stop.left, top: stop.top }}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ ...SPRING, delay: stopDelay(stop.left) }}
              >
                {stop.highlight && !still && (
                  // A soft marigold ring that breathes around the festival on the trip.
                  <m.span
                    className="absolute inset-0 rounded-full bg-marigold"
                    initial={{ scale: 1, opacity: 0.45 }}
                    animate={{ scale: [1, 2.6], opacity: [0.45, 0] }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: 'easeOut',
                      delay: stopDelay(stop.left) + 0.4,
                    }}
                  />
                )}
              </m.span>
              <m.span
                className="absolute text-sm leading-[1.35] text-white"
                style={{ left: `calc(${stop.left} - 8px)`, top: stop.labelTop }}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: EASE, delay: stopDelay(stop.left) + 0.1 }}
              >
                <span className={stop.highlight ? 'text-marigold' : 'text-line-strong'}>
                  {stop.date}
                </span>
                <br />
                <b className="font-semibold">{stop.title}</b>
              </m.span>
            </li>
          ))}
        </ol>
        <div className="absolute bottom-9 left-5 flex max-w-[min(380px,calc(100%-40px))] items-end gap-3 sm:left-10">
          <m.span
            className="flex"
            initial={{ opacity: 0, scale: 0.4, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ ...SOFT_SPRING, delay: LINE_START + 0.2 }}
          >
            <Sathi size={56} idle />
          </m.span>
          <m.p
            className="bubble m-0 origin-bottom-left bg-white text-base leading-[1.45] text-midnight"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...SOFT_SPRING, delay: LINE_START + 0.55 }}
          >
            <b>Namaste, I’m Sathi.</b> Your friend for this trip. Scroll down and I’ll show you
            around.
          </m.p>
        </div>
      </div>
    </section>
  );
}

const PART = {
  hidden: { opacity: 0, y: 28, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.7, ease: EASE } },
};

function NameStop() {
  const word = 'font-nepali text-[clamp(64px,9vw,128px)] leading-none font-bold';
  const sign = 'font-display text-[clamp(48px,6vw,88px)] leading-[1.3] font-medium text-marigold';
  return (
    <TrailStop id="name" number="१" label={<Bubble>First, my name. It’s two Nepali words.</Bubble>}>
      <m.h2
        id="name-h"
        variants={{
          hidden: {},
          show: { transition: { staggerChildren: 0.14, delayChildren: 0.1 } },
        }}
        className="m-0 flex flex-wrap items-start gap-[clamp(16px,3vw,40px)] font-normal"
      >
        <m.span variants={PART} className="flex flex-col">
          <span lang="ne" className={word}>
            यात्री
          </span>
          <span className="mt-2 font-sans text-lg tracking-normal text-slate">
            <b className="text-midnight">yatri</b> · traveller
          </span>
        </m.span>
        <m.span variants={PART} aria-hidden="true" className={sign}>
          +
        </m.span>
        <m.span variants={PART} className="flex flex-col">
          <span lang="ne" className={[word, 'text-laliguras'].join(' ')}>
            साथी
          </span>
          <span className="mt-2 font-sans text-lg tracking-normal text-slate">
            <b className="text-midnight">sathi</b> · friend, companion
          </span>
        </m.span>
        <m.span variants={PART} aria-hidden="true" className={sign}>
          =
        </m.span>
        <m.span
          variants={PART}
          className="max-w-[7em] pt-3.5 font-display text-[clamp(36px,4.4vw,60px)] leading-[1.02] font-semibold tracking-[-0.035em]"
        >
          a friend for the traveller.
        </m.span>
      </m.h2>
      <Stagger
        gap={0.12}
        className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-12 border-t border-line pt-10"
      >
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
      </Stagger>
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
      <Stagger
        gap={0.15}
        y={40}
        className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-10"
      >
        {WAYS.map((way) => (
          <article key={way.en} className="flex flex-col gap-[18px]">
            <m.div
              className="stamp w-[210px]"
              initial={{ rotate: 0 }}
              whileInView={{ rotate: parseFloat(way.rotate) }}
              viewport={VIEWPORT}
              transition={{ ...SOFT_SPRING, delay: 0.35 }}
              whileHover={{ rotate: 0, y: -8, scale: 1.03 }}
            >
              <img
                src={way.photo}
                alt={way.alt}
                className="block h-[230px] w-[190px] object-cover"
              />
            </m.div>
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
      </Stagger>
    </TrailStop>
  );
}

function CalendarStop({ month, setMonth }) {
  const mon = MONTHS[month];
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
                'relative flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-[1.5px] px-5 font-semibold transition-colors duration-300',
                on ? 'border-midnight text-white' : 'border-line-strong bg-white text-midnight',
              ].join(' ')}
            >
              {on && (
                <m.span
                  layoutId="month-pill"
                  transition={SPRING}
                  className="absolute -inset-[1.5px] rounded-full bg-midnight"
                />
              )}
              <span className="relative">{item.en}</span>
              <span lang="ne" className="relative font-nepali font-medium opacity-75">
                {item.ne}
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] items-start gap-6">
        <ol aria-live="polite" className="m-0 flex list-none flex-col p-0">
          {mon.list.map((f, i) => (
            <m.li
              key={`${month}-${f.name}`}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: i * 0.07 }}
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
            </m.li>
          ))}
        </ol>
        <aside className="flex flex-col gap-3.5 rounded-card bg-midnight p-7 text-white">
          <span className="flex items-center gap-2.5">
            <Sathi size={32} />
            <b>Sathi’s tip for {mon.name}</b>
          </span>
          <AnimatePresence mode="wait" initial={false}>
            <m.p
              key={month}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="m-0 text-[19px] leading-normal text-[#E6ECEF]"
            >
              {mon.tip}
            </m.p>
          </AnimatePresence>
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
                'relative min-h-12 cursor-pointer rounded-full border-[1.5px] px-[22px] font-semibold transition-colors duration-300',
                on ? 'border-white text-midnight' : 'border-[#3A4B57] bg-transparent text-white',
              ].join(' ')}
            >
              {on && (
                <m.span
                  layoutId="festival-pill"
                  transition={SPRING}
                  className="absolute -inset-[1.5px] rounded-full bg-white"
                />
              )}
              <span className="relative">{item.name}</span>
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
            <m.li
              key={`${fest}-${day}`}
              className="flex"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: i * 0.06 }}
            >
              <m.button
                type="button"
                onClick={() => setStep(i)}
                aria-current={i === current ? 'step' : undefined}
                className="flex min-h-11 flex-1 cursor-pointer flex-col gap-2.5 rounded-[24px] border-[1.5px] px-[18px] py-5 text-left text-white"
                initial={false}
                animate={{
                  backgroundColor: i === current ? '#1C2C38' : 'rgba(28,44,56,0)',
                  borderColor: i === current ? f.accent : '#22313C',
                }}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.3, ease: EASE }}
              >
                <m.span
                  className="flex origin-bottom-left"
                  initial={false}
                  animate={{ scale: i === current ? 1.08 : 1 }}
                  transition={SOFT_SPRING}
                >
                  <StorySymbol
                    kind={f.kind}
                    growth={growth}
                    color={on ? f.accent : '#3A4B57'}
                    lit={on}
                  />
                </m.span>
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
              </m.button>
            </m.li>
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
      <Stagger
        as="ol"
        itemAs="li"
        gap={0.18}
        className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-y-8 p-0"
        itemClassName="flex flex-col gap-3 pr-7"
      >
        {TRUST.map(([icon, title, text], i) => (
          <div key={title} className="contents">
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
                <m.span
                  aria-hidden="true"
                  className="flex-1 origin-left border-t-2 border-dotted border-line-strong"
                  variants={{
                    hidden: { scaleX: 0 },
                    show: { scaleX: 1, transition: { duration: 0.7, ease: EASE, delay: 0.25 } },
                  }}
                />
              )}
            </span>
            <b className="font-display text-[22px] font-semibold tracking-[-0.02em]">{title}</b>
            <span className="text-slate">{text}</span>
          </div>
        ))}
      </Stagger>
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
        <m.article
          initial={{ opacity: 0, x: 40, rotate: 2 }}
          whileInView={{ opacity: 1, x: 0, rotate: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
          whileHover={{ y: -6 }}
          className="grid grid-cols-[auto_1fr] items-start gap-6 rounded-card bg-white p-7 shadow-[0_30px_60px_-36px_rgb(11_22_32/0.35)] max-sm:grid-cols-1"
        >
          <m.div
            className="stamp w-[150px]"
            initial={{ rotate: 8, scale: 0.9 }}
            whileInView={{ rotate: -4, scale: 1 }}
            viewport={VIEWPORT}
            transition={{ ...SOFT_SPRING, delay: 0.55 }}
          >
            <img
              src={yomariPhoto}
              alt="Yomari on a brass plate"
              className="block h-40 w-[130px] object-cover"
            />
          </m.div>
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
        </m.article>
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

/** A thin marigold line along the top of the page that fills up as you walk down the trail. */
function TrailProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return (
    <m.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-50 h-1 origin-left bg-marigold"
    />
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
      <TrailProgress />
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
