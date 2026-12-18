import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';
import { isHttpUrl } from '../../shared/validate';
import './Button.css';

export type ButtonVariant = 'primary' | 'active' | 'accent' | 'plain' | 'danger';

interface Common {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
}

const classes = (variant: ButtonVariant, size: 'sm' | 'md', extra?: string) =>
  ['dd-btn', 'dd-display', `dd-btn--${variant}`, `dd-btn--${size}`, extra]
    .filter(Boolean)
    .join(' ');

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={classes(variant, size, className)} {...rest} />;
}

/**
 * A button-styled external link. Renders nothing unless `href` is http(s), and always opens in a
 * new tab without giving the page a handle back to the extension.
 */
export function ExternalButton({
  href,
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: Common & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'target' | 'rel'> & { href: string }) {
  if (!isHttpUrl(href)) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={classes(variant, size, className)}
      {...rest}
    >
      {children}
    </a>
  );
}
