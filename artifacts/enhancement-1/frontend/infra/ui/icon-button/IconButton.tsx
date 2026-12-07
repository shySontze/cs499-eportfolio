import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
}

export function IconButton({ children, className = '', ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition hover:border-border-focus hover:text-text-primary active:scale-95 ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  )
}

