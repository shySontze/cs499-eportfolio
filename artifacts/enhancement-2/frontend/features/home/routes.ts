import type { FeatureRouteConfig } from '@/app/routes/types'
import { HomeIcon } from '@/infra/ui'
import { HomePage } from './HomePage'

export const homeFeatureRoutes: FeatureRouteConfig = {
  app: 'outreach',
  basePath: '/',
  navLabel: 'Dashboard',
  icon: HomeIcon(),
  pages: [
    {
      id: 'home',
      label: 'Home',
      path: '',
      component: HomePage,
      access: 'public',
      layout: 'app',
      navVisible: true,
      title: 'Dashboard',
      description: 'Outreach application overview and health status',
    },
  ],
}

