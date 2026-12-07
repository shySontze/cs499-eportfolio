import type { ElementType, ReactNode } from 'react'

type TileVariant = 'default' | 'frosted'

interface TileProps {
  as?: ElementType
  eyebrow?: ReactNode
  title?: ReactNode
  titleAs?: ElementType
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  className?: string
  bodyClassName?: string
  variant?: TileVariant
}

function resolveVariantClasses(variant: TileVariant): string {
  if (variant === 'frosted') {
    return 'rounded-[var(--radius-control)] border border-border bg-surface px-6 py-8 backdrop-blur transition-colors duration-200 sm:px-8 sm:py-10'
  }

  return 'rounded-[var(--radius-control)] border border-border bg-surface p-6 transition-colors duration-200 sm:p-8'
}

export function Tile({
  as: Component = 'section',
  eyebrow,
  title,
  titleAs: TitleComponent = 'h2',
  description,
  children,
  footer,
  className = '',
  bodyClassName = '',
  variant = 'default',
}: TileProps) {
  const rootClassName = `${resolveVariantClasses(variant)} ${className}`.trim()

  return (
    <Component className={rootClassName}>
      {eyebrow ? (
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-text-secondary">{eyebrow}</p>
      ) : null}
      {title ? (
        <TitleComponent className={`${eyebrow ? 'mt-1' : ''} text-2xl font-normal tracking-[-0.04em] text-text-primary sm:text-[2rem]`}>
          {title}
        </TitleComponent>
      ) : null}
      {description ? (
        <p className="mt-2 text-sm leading-6 text-text-secondary">{description}</p>
      ) : null}
      {children ? <div className={`${title ? 'mt-6' : ''} ${bodyClassName}`.trim()}>{children}</div> : null}
      {footer ? <div className="mt-4">{footer}</div> : null}
    </Component>
  )
}

