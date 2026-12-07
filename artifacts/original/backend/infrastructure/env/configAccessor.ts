import type { InfrastructureConfig } from '@/infrastructure/env/schema';

let appConfig: InfrastructureConfig | null = null;

export function setAppConfig(config: InfrastructureConfig): void {
  appConfig = config;
}

export function getAppConfig(): InfrastructureConfig {
  if (!appConfig) {
    throw new Error('Infrastructure configuration has not been initialized. Call initializeInfrastructure() first.');
  }

  return appConfig;
}

