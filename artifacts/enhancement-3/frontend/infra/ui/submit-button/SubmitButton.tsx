import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface SubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  loading?: boolean
  variant?: 'primary' | 'secondary'
}

export function SubmitButton({
  children,
  loading = false,
  disabled,
  variant = 'primary',
  className = '',
  ...props
}: SubmitButtonProps) {
  const baseClasses = 'inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed'
  const variantClasses = variant === 'primary'
    ? 'bg-text-primary text-surface hover:opacity-90 focus:ring-text-primary'
    : 'border border-border bg-surface text-text-primary hover:bg-surface-muted focus:ring-border'

  return (
    <button
      disabled={disabled || loading}
      className={`${baseClasses} ${variantClasses} ${className}`.trim()}
      {...props}
    >
      {loading ? (
        <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : null}
      {children}
    </button>
  )
}

