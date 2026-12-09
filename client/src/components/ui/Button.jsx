import { buttonClasses } from './buttonStyles.js';

export default function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  type = 'button',
  className = '',
  children,
  ...props
}) {
  return (
    <button type={type} className={buttonClasses({ variant, size, block, className })} {...props}>
      {children}
    </button>
  );
}
