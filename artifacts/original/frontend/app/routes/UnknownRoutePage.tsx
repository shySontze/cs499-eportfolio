import { Tile } from '@/infra/ui'

export function UnknownRoutePage() {
  return (
    <section className="flex min-h-screen items-center justify-center bg-surface-muted px-4 py-10 sm:px-6">
      <Tile
        eyebrow="Routing"
        title="Unknown route"
        titleAs="h1"
        description="The page you requested is not registered in the application route map."
      >
        <div className="text-sm text-text-secondary">
          Check the URL or register this route in your feature routes module.
        </div>
      </Tile>
    </section>
  )
}

