import { getDatabasePolicy } from '@/infrastructure/env/policy';
import type { DatabaseSectionConfig, RuntimeEnvironment } from '@/infrastructure/env/schema';
import {
  parseBoolean,
  resolvePolicyBoolean,
  resolvePolicyNumber,
  resolvePolicyString,
} from '@/infrastructure/env/runtime/configUtils';

export function loadDatabaseConfig(
  envSource: NodeJS.ProcessEnv,
  env: RuntimeEnvironment,
): DatabaseSectionConfig {
  const policy = getDatabasePolicy(env);
  const rawDialect = (envSource.DB_DIALECT ?? policy.dialect).toLowerCase();
  const dialect: 'postgres' | 'sqlite' = rawDialect === 'postgres' ? 'postgres' : 'sqlite';

  return {
    enabled: policy.enabled,
    syncEnabled: parseBoolean(envSource.DATABASE_SYNC_ENABLED ?? envSource.SYNC_DB, policy.syncEnabled),
    syncAlter: resolvePolicyBoolean(env, envSource, 'DATABASE_SYNC_ALTER', policy.syncAlter),
    dialect,
    storage: resolvePolicyString(env, envSource, 'DB_STORAGE', policy.storage ?? './data/app.sqlite'),
    host: resolvePolicyString(env, envSource, 'DB_HOST', '127.0.0.1'),
    port: resolvePolicyNumber(env, envSource, 'DB_PORT', policy.port),
    username: resolvePolicyString(env, envSource, 'DB_USER', 'postgres'),
    password: resolvePolicyString(env, envSource, 'DB_PASSWORD', ''),
    database: resolvePolicyString(env, envSource, 'DB_NAME', policy.database),
    ssl: resolvePolicyBoolean(env, envSource, 'DB_SSL', policy.ssl),
  };
}

