import type { InfrastructureConfig } from '@/infrastructure/env/schema';

export function validateConfig(config: InfrastructureConfig): InfrastructureConfig {
  if (config.app.port <= 0) {
    throw new Error('App port must be greater than zero');
  }

  if (config.database.enabled && config.database.dialect === 'postgres') {
    if (!config.database.host) {
      throw new Error('Database host must be configured when Postgres is enabled');
    }
    if (!config.database.database) {
      throw new Error('Database name must be configured when Postgres is enabled');
    }
  }

  return config;
}

