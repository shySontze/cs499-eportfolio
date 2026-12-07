import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { ChevronIcon } from '../icons'
import { useTheme } from '@/infra/theme-provider/ThemeProvider'

export interface AppNavPage {
  id: string
  label: string
  icon?: ReactNode
  description?: string
}

export interface AppNavDefinition {
  id: string
  label: string
  icon?: ReactNode
  pages: AppNavPage[]
}

interface VerticalNavBarProps {
  apps: AppNavDefinition[]
  activeAppId: string
  activePageId: string
  onNavigate: (appId: string, pageId: string) => void
  mobileOpen?: boolean
  onMobileOpenChange?: (open: boolean) => void
}

interface HorizontalNavBarProps {
  app: AppNavDefinition
  activePageId: string
  onNavigate: (pageId: string) => void
  leadingControl?: ReactNode
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition-all hover:border-border-focus hover:text-text-primary active:scale-95"
      aria-label="Toggle theme"
    >
      {isDark ? <MoonIcon /> : <SunIcon />}
    </button>
  )
}

export function VerticalNavBar({
  apps,
  activeAppId,
  activePageId,
  onNavigate,
  mobileOpen = false,
  onMobileOpenChange,
}: VerticalNavBarProps) {
  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          onClick={() => onMobileOpenChange?.(false)}
          className="fixed inset-0 z-30 bg-black/20 backdrop-blur-[1px] lg:hidden"
          aria-label="Close navigation"
        />
      ) : null}

      <aside
        className={`${
          mobileOpen ? 'translate-x-0 opacity-100' : '-translate-x-full opacity-0'
        } fixed inset-y-4 left-4 z-40 w-[18rem] rounded-2xl border border-border bg-surface p-4 transition duration-300 lg:static lg:translate-x-0 lg:opacity-100 flex flex-col justify-between`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-lg font-bold tracking-tight text-text-primary">Outreach</span>
            <ThemeToggle />
          </div>

          <nav className="space-y-1">
            {apps.flatMap((app) => app.pages.map((page) => ({ app, page }))).map(({ app, page }) => {
              const isActive = app.id === activeAppId && page.id === activePageId
              return (
                <button
                  key={`${app.id}:${page.id}`}
                  type="button"
                  onClick={() => {
                    onNavigate(app.id, page.id)
                    onMobileOpenChange?.(false)
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                    isActive
                      ? 'bg-surface-muted font-semibold text-text-primary'
                      : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {page.icon ?? app.icon}
                    <span>{page.label}</span>
                  </span>
                  <ChevronIcon open={isActive} />
                </button>
              )
            })}
          </nav>
        </div>

        <div className="border-t border-border pt-3 text-xs text-text-secondary">
          Outreach Infrastructure v1.0
        </div>
      </aside>
    </>
  )
}

export function HorizontalNavBar({
  app,
  activePageId,
  onNavigate,
  leadingControl,
}: HorizontalNavBarProps) {
  return (
    <nav className="w-full rounded-2xl border border-border bg-surface p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {leadingControl}
          <span className="px-2 font-medium text-text-primary">{app.label}</span>
        </div>
        <div className="flex items-center gap-1">
          {app.pages.map((page) => {
            const active = page.id === activePageId
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => onNavigate(page.id)}
                className={`rounded-lg px-3 py-1.5 text-sm transition ${
                  active
                    ? 'bg-surface-muted font-medium text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {page.label}
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

export function useResolvedApp(apps: AppNavDefinition[], activeAppId: string) {
  return useMemo(() => {
    return apps.find((app) => app.id === activeAppId) ?? apps[0]
  }, [activeAppId, apps])
}

