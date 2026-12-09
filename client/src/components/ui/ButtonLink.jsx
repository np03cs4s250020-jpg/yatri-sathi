import { Link } from 'react-router-dom';
import { buttonClasses } from './buttonStyles.js';

/** A router link that looks like a button. */
export default function ButtonLink({
  variant = 'primary',
  size = 'md',
  block = false,
  className = '',
  ...props
}) {
  return <Link className={buttonClasses({ variant, size, block, className })} {...props} />;
}
