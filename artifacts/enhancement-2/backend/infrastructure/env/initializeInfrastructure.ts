import { setAppConfig } from '@/infrastructure/env/configAccessor';
import { loadConfig } from '@/infrastructure/env/loadConfig';
import type { InfrastructureConfig, LoadConfigDependencies } from '@/infrastructure/env/schema';

export interface InitializeInfrastructureOptions extends LoadConfigDependencies {
  config?: InfrastructureConfig;
}

let initializedConfig: InfrastructureConfig | null = null;
let initializationPromise: Promise<InfrastructureConfig> | null = null;

export async function initializeInfrastructure(
  options: InitializeInfrastructureOptions = {},
): Promise<InfrastructureConfig> {
  if (options.config) {
    initializationPromise = null;
    setAppConfig(options.config);
    return options.config;
  }

  if (initializedConfig) {
    setAppConfig(initializedConfig);
    return initializedConfig;
  }

  initializationPromise ??= loadConfig(options).then((config) => {
    initializedConfig = config;
    setAppConfig(config);
    return config;
  });

  return initializationPromise;
}

