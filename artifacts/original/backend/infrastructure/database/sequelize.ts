import fs from 'node:fs';
import path from 'node:path';
import { Sequelize } from 'sequelize';
import type { DatabaseSectionConfig } from '@/infrastructure/env/schema';
import { createModuleLogger } from '@/infrastructure/logging';

export interface DatabaseRuntime {
  enabled: boolean;
  sequelize: Sequelize | null;
  getConnectionString: () => string | null;
  close: () => Promise<void>;
}

let activeDatabaseRuntime: DatabaseRuntime | null = null;

export function setDatabaseRuntime(runtime: DatabaseRuntime | null): void {
  activeDatabaseRuntime = runtime;
}

export function getDatabaseRuntime(): DatabaseRuntime {
  if (!activeDatabaseRuntime) {
    throw new Error('DatabaseRuntime accessed before initialization. Infrastructure must call setDatabaseRuntime() first.');
  }
  return activeDatabaseRuntime;
}

export type SequelizeFactory = new (...args: any[]) => Sequelize;

export function buildConnectionString(config: DatabaseSectionConfig): string {
  if (config.dialect === 'sqlite') {
    return config.storage || ':memory:';
  }
  const password = encodeURIComponent(config.password);
  const base = `postgres://${config.username}:${password}@${config.host}:${config.port}/${config.database}`;
  return config.ssl ? `${base}?sslmode=require` : base;
}

export async function initializeDatabase(
  config: DatabaseSectionConfig,
  options: { sequelizeFactory?: SequelizeFactory } = {},
): Promise<DatabaseRuntime> {
  if (!config.enabled) {
    return {
      enabled: false,
      sequelize: null,
      getConnectionString: () => null,
      close: async () => undefined,
    };
  }

  const logger = createModuleLogger('bootstrap_database', {
    dialect: config.dialect,
    host: config.host,
    port: config.port,
    databaseName: config.database,
  });

  logger.info({ event: 'database_connect', outcome: 'started' }, `connecting to ${config.dialect}`);
  const SequelizeCtor = options.sequelizeFactory ?? (Sequelize as unknown as SequelizeFactory);

  let sequelize: Sequelize;
  if (config.dialect === 'sqlite') {
    const storagePath = config.storage ?? './data/app.sqlite';
    if (storagePath !== ':memory:') {
      const storageDir = path.dirname(path.resolve(storagePath));
      if (!fs.existsSync(storageDir)) {
        fs.mkdirSync(storageDir, { recursive: true });
      }
    }
    sequelize = new SequelizeCtor({
      dialect: 'sqlite',
      storage: storagePath,
      logging: false,
    });
  } else {
    sequelize = new SequelizeCtor(config.database, config.username, config.password, {
      host: config.host,
      port: config.port,
      dialect: config.dialect,
      logging: false,
      ...(config.ssl
        ? {
            dialectOptions: {
              ssl: {
                require: true,
                rejectUnauthorized: false,
              },
            },
          }
        : {}),
    });
  }

  try {
    await sequelize.authenticate();
    logger.info({ event: 'database_connect', outcome: 'success' }, `${config.dialect} connected`);
  } catch (error) {
    logger.error(
      {
        err: error instanceof Error ? error : new Error('Unknown database connection error'),
        event: 'database_connect',
        outcome: 'failure',
      },
      `${config.dialect} connection failed`,
    );
    throw error;
  }

  return {
    enabled: true,
    sequelize,
    getConnectionString: () => buildConnectionString(config),
    close: async () => {
      await sequelize.close();
    },
  };
}

