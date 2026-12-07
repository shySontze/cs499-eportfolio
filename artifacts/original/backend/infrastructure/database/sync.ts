import path from 'node:path';
import type { Sequelize } from 'sequelize';
import type { DatabaseSectionConfig, RuntimeEnvironment } from '@/infrastructure/env/schema';
import { importModels } from '@/infrastructure/database/modelDiscovery';
import { createModuleLogger } from '@/infrastructure/logging';

export interface SyncDatabaseOptions {
  sequelize: Sequelize | null;
  config: DatabaseSectionConfig;
  env: RuntimeEnvironment;
  rootDir: string;
}

export async function syncDatabase({ sequelize, config, env, rootDir }: SyncDatabaseOptions): Promise<void> {
  if (!sequelize || !config.enabled || !config.syncEnabled) {
    return;
  }

  if (env === 'production') {
    throw new Error('Database sync is disabled in production');
  }

  const logger = createModuleLogger('bootstrap_database_sync');
  const modelRoot = path.resolve(rootDir);
  const models = await importModels(sequelize, modelRoot);

  logger.info({
    event: 'database_models_discovered',
    count: models.length,
    models,
  }, 'discovered database models');

  for (const model of Object.values(sequelize.models)) {
    if (typeof (model as any).associate === 'function') {
      (model as any).associate(sequelize.models);
    }
  }

  const shouldAlter = config.dialect === 'sqlite' ? false : config.syncAlter;
  await sequelize.sync({ alter: shouldAlter });
  logger.info({ event: 'database_synced', outcome: 'success' }, 'database synchronized successfully');
}

