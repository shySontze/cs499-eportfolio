import type { ReactNode } from 'react'
import { UnknownRoutePage } from '@/app/routes/UnknownRoutePage'
import { appRouteRegistry, buildFullPath, type AppConfig, type AppPageConfig } from '@/app/routes'
import { AppLayout, AuthLayout, type AppNavDefinition } from '@/infra/ui'
import { BrowserRouterProvider } from './browserRouter'
import { PrivateRoute } from './PrivateRoute'
import { useAppRouter } from './useAppRouter'

function buildAppNavigation(app: AppConfig): AppNavDefinition {
  return {
    id: app.app,
    label: app.navLabel,
    icon: app.icon,
    pages: Object.values(app.pages)
      .filter((page) => page.navVisible)
      .map((page) => ({
        id: page.id,
        label: page.label,
        icon: page.icon,
      })),
  }
}

function LayoutWrapper({
  app,
  page,
  children,
}: {
  app: AppConfig
  page: AppPageConfig
  children: ReactNode
}) {
  const { navigate } = useAppRouter()

  if (page.layout === 'auth') {
    return (
      <AuthLayout
        eyebrow={page.eyebrow}
        title={page.title ?? page.label}
        description={page.description}
        hideHeader={page.hideHeader}
      >
        {children}
      </AuthLayout>
    )
  }

  if (page.layout === 'app') {
    const apps = appRouteRegistry.map(buildAppNavigation).filter((entry) => entry.pages.length > 0)

    return (
      <AppLayout
        apps={apps}
        activeAppId={app.app}
        activePageId={page.id}
        onNavigate={(appId, pageId) => {
          const nextApp = appRouteRegistry.find((entry) => entry.app === appId)
          const nextPage = nextApp ? Object.values(nextApp.pages).find((entry) => entry.id === pageId) : null

          if (nextApp && nextPage) {
            navigate(buildFullPath(nextApp, nextPage))
          }
        }}
        headerTitle={page.title ?? page.label}
        headerDescription={page.description}
      >
        {children}
      </AppLayout>
    )
  }

  return <>{children}</>
}

function RouteRenderer() {
  const { path } = useAppRouter()

  function pathMatches(routePath: string, currentPath: string): boolean {
    const routeSegments = routePath.split('/').filter(Boolean)
    const currentSegments = currentPath.split('/').filter(Boolean)

    if (routeSegments.length !== currentSegments.length) {
      return false
    }

    return routeSegments.every((segment, index) => segment.startsWith(':') || segment === currentSegments[index])
  }

  const match = appRouteRegistry.flatMap((app) =>
    Object.values(app.pages).map((page) => ({
      app,
      page,
      fullPath: buildFullPath(app, page),
    })),
  ).find((route) => pathMatches(route.fullPath, path))

  if (!match) {
    return <UnknownRoutePage />
  }

  const PageComponent = match.page.component

  return (
    <PrivateRoute access={match.page.access}>
      <LayoutWrapper app={match.app} page={match.page}>
        <PageComponent />
      </LayoutWrapper>
    </PrivateRoute>
  )
}

export function AppRouter() {
  return (
    <BrowserRouterProvider>
      <RouteRenderer />
    </BrowserRouterProvider>
  )
}

