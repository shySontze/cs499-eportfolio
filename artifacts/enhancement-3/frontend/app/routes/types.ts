import type { ComponentType, ReactNode } from 'react'

export type RouteAccess = 'public' | 'guest_only' | 'private' | 'admin_only'
export type LayoutType = 'auth' | 'app' | 'plain'

export interface AppPageConfig {
  id: string
  label: string
  path: string
  component: ComponentType
  access: RouteAccess
  layout: LayoutType
  hideHeader?: boolean
  navVisible?: boolean
  icon?: ReactNode
  eyebrow?: string
  title?: string
  description?: string
}

export interface AppConfig {
  app: string
  basePath: string
  navLabel: string
  icon?: ReactNode
  pages: Record<string, AppPageConfig>
}

export interface FeatureRouteConfig {
  app: string
  basePath: string
  navLabel: string
  icon?: ReactNode
  pages: AppPageConfig[]
}

