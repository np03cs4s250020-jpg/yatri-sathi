// One feel for every animation on the site: quick to start, soft to land, never bouncy on text.
export const EASE = [0.22, 1, 0.36, 1];
export const SPRING = { type: 'spring', stiffness: 380, damping: 26 };
export const SOFT_SPRING = { type: 'spring', stiffness: 220, damping: 24 };

/** Fade up into place. Used by Reveal and by stagger children. */
export const fadeUp = (y = 24, duration = 0.6) => ({
  hidden: { opacity: 0, y },
  show: { opacity: 1, y: 0, transition: { duration, ease: EASE } },
});

/** A parent that shows its children one after another. */
export const staggerParent = (gap = 0.08, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

// Scroll reveals play once, when about a fifth of the element is on screen.
export const VIEWPORT = { once: true, amount: 0.2 };
