import { useState } from 'react'
import type { ReactNode } from 'react'
import { HorizontalNavBar, VerticalNavBar, type AppNavDefinition } from '../nav-bars/NavBars'
import { MenuIcon } from '../icons'

interface AppLayoutProps {
  apps: AppNavDefinition[]
  activeAppId: string
  activePageId: string
  onNavigate: (appId: string, pageId: string) => void
  headerTitle?: string
  headerDescription?: string
  children: ReactNode
}

export function AppLayout({
  apps,
  activeAppId,
  activePageId,
  onNavigate,
  children,
}: AppLayoutProps) {
  const activeApp = apps.find((app) => app.id === activeAppId) ?? apps[0]
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8">
      <div className="mx-auto flex max-w-7xl gap-6">
        <VerticalNavBar
          apps={apps}
          activeAppId={activeApp?.id ?? ''}
          activePageId={activePageId}
          onNavigate={onNavigate}
          mobileOpen={mobileNavOpen}
          onMobileOpenChange={setMobileNavOpen}
        />

        <div className="min-w-0 flex-1 space-y-4">
          {activeApp ? (
            <HorizontalNavBar
              app={activeApp}
              activePageId={activePageId}
              onNavigate={(pageId) => onNavigate(activeApp.id, pageId)}
              leadingControl={
                <button
                  type="button"
                  onClick={() => setMobileNavOpen((current) => !current)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition hover:border-border-focus hover:text-text-primary lg:hidden"
                  aria-label="Toggle navigation"
                >
                  <MenuIcon />
                </button>
              }
            />
          ) : null}

          <main>{children}</main>
        </div>
      </div>
    </div>
  )
}

