import type { FeatureRouteConfig } from '@/app/routes/types'
import { CampaignIcon } from '@/infra/ui'
import { CampaignsPage } from './CampaignsPage'

export const campaignsFeatureRoutes: FeatureRouteConfig = {
  app: 'campaigns',
  basePath: '/campaigns',
  navLabel: 'Campaigns',
  icon: CampaignIcon(),
  pages: [
    {
      id: 'campaigns',
      label: 'Campaigns',
      path: '',
      component: CampaignsPage,
      access: 'public',
      layout: 'app',
      navVisible: true,
      title: 'Campaigns & Audiences',
      description: 'Manage static audiences, campaign configurations, and live eligibility exports',
    },
  ],
}

