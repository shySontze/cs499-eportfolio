import type { FeatureRouteConfig } from '@/app/routes/types'
import { BuildingIcon } from '@/infra/ui'
import { BusinessesPage } from './BusinessesPage'

export const businessesFeatureRoutes: FeatureRouteConfig = {
  app: 'businesses',
  basePath: '/businesses',
  navLabel: 'Businesses',
  icon: BuildingIcon(),
  pages: [
    {
      id: 'businesses',
      label: 'Directory',
      path: '',
      component: BusinessesPage,
      access: 'public',
      layout: 'app',
      navVisible: true,
      title: 'Businesses Directory',
      description: 'Manage prospects, CSV batch imports, manual edits, and suppressions',
    },
  ],
}

