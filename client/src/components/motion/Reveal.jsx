import { Children } from 'react';
import { m } from 'motion/react';
import { fadeUp, staggerParent, VIEWPORT } from './tokens.js';

/** Fades its content up into place when it scrolls into view (or on mount with `onMount`). */
export function Reveal({ as = 'div', y = 24, delay = 0, onMount = false, className, children }) {
  const Tag = m[as];
  const variants = fadeUp(y);
  return (
    <Tag
      className={className}
      variants={{
        ...variants,
        show: { ...variants.show, transition: { ...variants.show.transition, delay } },
      }}
      initial="hidden"
      {...(onMount ? { animate: 'show' } : { whileInView: 'show', viewport: VIEWPORT })}
    >
      {children}
    </Tag>
  );
}

/**
 * Shows each child one after another as the group scrolls into view.
 * Every child is wrapped in its own element (`itemAs`, with `itemClassName`), so pass a list of
 * plain items; the wrapper keeps flex and grid layouts intact.
 */
export function Stagger({
  as = 'div',
  itemAs = 'div',
  gap = 0.08,
  delay = 0,
  y = 24,
  onMount = false,
  className,
  itemClassName,
  children,
}) {
  const Tag = m[as];
  const Item = m[itemAs];
  return (
    <Tag
      className={className}
      variants={staggerParent(gap, delay)}
      initial="hidden"
      {...(onMount ? { animate: 'show' } : { whileInView: 'show', viewport: VIEWPORT })}
    >
      {Children.toArray(children).map((child) => (
        <Item key={child.key} variants={fadeUp(y)} className={itemClassName}>
          {child}
        </Item>
      ))}
    </Tag>
  );
}
