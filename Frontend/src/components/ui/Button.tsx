import type { ReactNode } from 'react'

export type ButtonKind = 'primary' | 'secondary' | 'icon' | 'ghost'

interface ButtonProps {
  children: ReactNode
  kind?: ButtonKind
  onClick?: () => void
  className?: string
  ariaLabel?: string
  type?: 'button' | 'submit' | 'reset'
  href?: string
  target?: string
  rel?: string
}

export function Button({
  children,
  kind = 'primary',
  onClick,
  className = '',
  ariaLabel,
  type = 'button',
  href,
  target,
  rel,
}: ButtonProps) {
  const classes = `button button--${kind} ${className}`.trim()

  if (href) {
    return (
      <a
        href={href}
        target={target}
        rel={rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)}
        aria-label={ariaLabel}
        className={classes}
      >
        {children}
      </a>
    )
  }

  return (
    <button type={type} aria-label={ariaLabel} className={classes} onClick={onClick}>
      {children}
    </button>
  )
}
