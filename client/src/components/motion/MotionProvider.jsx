import { LazyMotion, MotionConfig, domMax } from 'motion/react';

/**
 * Loads the animation features once for the whole app (components use `m.*`), and follows the
 * visitor's "reduce motion" setting: movement is switched off and only gentle fades remain.
 */
export default function MotionProvider({ children }) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
