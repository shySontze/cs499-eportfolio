import { useQuery } from '@tanstack/react-query'
import apiClient from '@/infra/axios/axios'
import { Tile, SubmitButton } from '@/infra/ui'

interface HealthResponse {
  success: boolean
  dynamicRoutesLoaded: boolean
  dbEnabled: boolean
  dialect: string
  environment: string
  timestamp: string
}

export function HomePage() {
  const { data, isLoading, isError, refetch, isFetching } = useQuery<HealthResponse>({
    queryKey: ['healthcheck'],
    queryFn: async () => {
      const response = await apiClient.get<HealthResponse>('/healthcheck')
      return response.data
    },
  })

  return (
    <div className="space-y-6">
      <Tile
        eyebrow="Architecture Mirror"
        title="Welcome to Outreach"
        description="Bootstrapped with React 19, Node.js Express, TypeScript, and enterprise infrastructure."
      >
        <div className="mt-4 flex flex-wrap gap-3">
          <SubmitButton
            onClick={() => refetch()}
            loading={isFetching}
            variant="secondary"
          >
            Refresh Healthcheck
          </SubmitButton>
        </div>
      </Tile>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Tile
          eyebrow="Backend Service"
          title="Dynamic Routes"
          description="Routes dynamically loaded via file discovery (*.route.ts)"
        >
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Status:</span>
              <span className="font-semibold text-emerald-600">
                {isLoading ? 'Checking...' : data?.dynamicRoutesLoaded ? 'Active' : 'Offline'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Route:</span>
              <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs font-mono">
                /api/healthcheck
              </code>
            </div>
          </div>
        </Tile>

        <Tile
          eyebrow="Data Layer"
          title="Sequelize ORM"
          description="PostgreSQL & SQLite dialect with automatic model discovery"
        >
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Database:</span>
              <span className="font-semibold text-emerald-600">
                {isLoading ? 'Connecting...' : data?.dbEnabled ? 'Connected' : 'Disabled'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Dialect:</span>
              <span className="font-mono text-xs uppercase font-medium">
                {data?.dialect ?? 'SQLite'}
              </span>
            </div>
          </div>
        </Tile>

        <Tile
          eyebrow="Runtime"
          title="Server Runtime"
          description="Pino structured logging, correlation IDs, graceful shutdown"
        >
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Environment:</span>
              <span className="capitalize font-medium">
                {data?.environment ?? 'Local'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">API Proxy:</span>
              <span className="font-medium text-emerald-600">Active (:5173 ➔ :3000)</span>
            </div>
          </div>
        </Tile>
      </div>

      {isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          Backend connection not yet established. Run <code>npm run dev</code> in <code>backend/</code>.
        </div>
      ) : null}
    </div>
  )
}

