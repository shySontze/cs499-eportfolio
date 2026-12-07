import type { AppConfig, AppPageConfig, FeatureRouteConfig } from './types'
import { homeFeatureRoutes } from '@/features/home/routes'
import { businessesFeatureRoutes } from '@/features/businesses/routes'
import { campaignsFeatureRoutes } from '@/features/campaigns/routes'

function resolveFullPath(basePath: string, pagePath: string): string {
  if (pagePath.startsWith('/')) {
    return pagePath
  }

  if (!basePath || basePath === '/') {
    return pagePath ? `/${pagePath}` : '/'
  }

  return pagePath ? `${basePath}/${pagePath}` : basePath
}

function composeAppRouteRegistry(featureRoutes: FeatureRouteConfig[]): AppConfig[] {
  const apps = new Map<string, AppConfig>()

  for (const featureRoute of featureRoutes) {
    const existingApp = apps.get(featureRoute.app)

    if (!existingApp) {
      apps.set(featureRoute.app, {
        app: featureRoute.app,
        basePath: featureRoute.basePath,
        navLabel: featureRoute.navLabel,
        icon: featureRoute.icon,
        pages: Object.fromEntries(featureRoute.pages.map((page) => [page.id, page])),
      })
      continue
    }

    if (existingApp.basePath !== featureRoute.basePath || existingApp.navLabel !== featureRoute.navLabel) {
      throw new Error(`Feature route app "${featureRoute.app}" has inconsistent app-level metadata`)
    }

    for (const page of featureRoute.pages) {
      if (existingApp.pages[page.id]) {
        throw new Error(`Duplicate route id detected: ${featureRoute.app}.${page.id}`)
      }

      existingApp.pages[page.id] = page
    }
  }

  return Array.from(apps.values())
}

function validateRegistry(registry: AppConfig[]): void {
  const seenPaths = new Set<string>()

  for (const app of registry) {
    if (!app.basePath && app.basePath !== '') {
      throw new Error(`Route registry app "${app.app}" is missing basePath`)
    }

    for (const page of Object.values(app.pages)) {
      const fullPath = resolveFullPath(app.basePath, page.path)

      if (seenPaths.has(fullPath)) {
        throw new Error(`Duplicate route path detected: ${fullPath}`)
      }

      if (!page.access || !page.layout || !page.component) {
        throw new Error(`Invalid route registry entry for page "${page.id}"`)
      }

      seenPaths.add(fullPath)
    }
  }
}

export const appRouteRegistry = composeAppRouteRegistry([
  homeFeatureRoutes,
  businessesFeatureRoutes,
  campaignsFeatureRoutes,
])

validateRegistry(appRouteRegistry)

export function buildFullPath(app: AppConfig, page: AppPageConfig): string {
  return resolveFullPath(app.basePath, page.path)
}

export type { AppConfig, AppPageConfig, FeatureRouteConfig, LayoutType, RouteAccess } from './types'

