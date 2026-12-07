import { loadDotenv } from '@/infrastructure/env/providers/dotenvProvider';
import { loadAppConfig } from '@/infrastructure/env/sections/app';
import { loadDatabaseConfig } from '@/infrastructure/env/sections/database';
import type {
  InfrastructureConfig,
  LoadConfigDependencies,
} from '@/infrastructure/env/schema';
import { normalizeEnvironment } from '@/infrastructure/env/runtime/configUtils';
import { validateConfig } from '@/infrastructure/env/runtime/validateConfig';

export async function loadConfig(dependencies: LoadConfigDependencies = {}): Promise<InfrastructureConfig> {
  const envSource = dependencies.envSource ?? loadDotenv();
  const env = normalizeEnvironment(envSource.APP_ENV ?? envSource.ENV ?? envSource.NODE_ENV);

  return validateConfig({
    app: loadAppConfig(envSource, env),
    database: loadDatabaseConfig(envSource, env),
  });
}

export { normalizeEnvironment } from '@/infrastructure/env/runtime/configUtils';

