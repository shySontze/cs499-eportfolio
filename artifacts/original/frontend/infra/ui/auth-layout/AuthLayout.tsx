import type { ReactNode } from 'react'

interface AuthLayoutProps {
  eyebrow?: string
  title?: string
  description?: string
  hideHeader?: boolean
  footer?: ReactNode
  children: ReactNode
}

export function AuthLayout({
  eyebrow,
  title,
  description,
  hideHeader = false,
  footer,
  children,
}: AuthLayoutProps) {
  const showHeader = !hideHeader && (eyebrow || title || description)

  return (
    <div className="flex min-h-screen flex-col bg-surface-muted">
      <section className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 sm:p-10 shadow-sm">
          {showHeader ? (
            <div className="mb-6 space-y-1">
              {eyebrow ? (
                <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary">{eyebrow}</p>
              ) : null}
              {title ? <h1 className="text-2xl font-bold text-text-primary">{title}</h1> : null}
              {description ? <p className="text-sm text-text-secondary">{description}</p> : null}
            </div>
          ) : null}
          <div>{children}</div>
          {footer ? <div className="mt-6 border-t border-border pt-4">{footer}</div> : null}
        </div>
      </section>
    </div>
  )
}

