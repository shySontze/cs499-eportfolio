import http from 'node:http';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { initializeDatabase, setDatabaseRuntime } from '@/infrastructure/database/sequelize';
import { syncDatabase } from '@/infrastructure/database/sync';
import { initializeInfrastructure } from '@/infrastructure/env/initializeInfrastructure';
import type { InfrastructureConfig } from '@/infrastructure/env/schema';
import { attachRequestLogging, configureRootLogger, createModuleLogger, logUnhandledRequestError } from '@/infrastructure/logging';
import { createGracefulShutdown } from '@/infrastructure/runtime/gracefulShutdown';
import type { ApplicationDependencies } from '@/infrastructure/runtime/dependencyContainer';
import { loadDynamicRoutes } from '@/infrastructure/http/dynamicRoutes';
import { configureClientIpProvenance } from '@/infrastructure/http/clientIpProvenance';

export interface BootstrapOverrides {
  config?: InfrastructureConfig;
  startListening?: boolean;
  databaseFactory?: Parameters<typeof initializeDatabase>[1];
}

const CORS_ALLOWED_ORIGINS = new Set(['http://localhost:5173', 'http://127.0.0.1:5173']);

function isAllowedCorsOrigin(origin: string, env: InfrastructureConfig['app']['env'], configuredFrontend?: string): boolean {
  if (CORS_ALLOWED_ORIGINS.has(origin)) {
    return true;
  }
  if (configuredFrontend && origin === configuredFrontend) {
    return true;
  }
  return (env === 'test' || env === 'local') && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
}

function resolveBackendRootDir(cwd: string): string {
  return path.basename(cwd) === 'backend' ? cwd : path.resolve(cwd, 'backend');
}

async function createApp(
  dependencies: Pick<ApplicationDependencies, 'config' | 'database'>,
): Promise<express.Express> {
  const app = express();

  configureClientIpProvenance(app, dependencies.config.app.env);

  app.use(helmet());
  app.use(attachRequestLogging());

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && isAllowedCorsOrigin(origin, dependencies.config.app.env, dependencies.config.app.frontendBaseUrl)) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Vary', 'Origin');
      res.header('Access-Control-Allow-Credentials', 'true');
      res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Test-Support-Secret, X-Request-ID, Accept');
      res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    }

    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }

    next();
  });

  app.use(cookieParser());
  app.use(express.json({
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  }));
  app.use(express.urlencoded({
    extended: true,
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  }));

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      environment: dependencies.config.app.env,
      services: {
        database: dependencies.database.enabled,
      },
    });
  });

  await loadDynamicRoutes(
    app,
    dependencies,
    resolveBackendRootDir(process.cwd()),
  );

  app.use(logUnhandledRequestError);

  return app;
}

export async function bootstrapApplication(overrides: BootstrapOverrides = {}): Promise<ApplicationDependencies> {
  const config = await initializeInfrastructure({ config: overrides.config });
  configureRootLogger({
    env: config.app.env,
    level: config.app.logLevel,
    debugScopes: config.app.debugLogScopes,
    debugExcludeScopes: config.app.debugLogExcludeScopes,
  });

  const logger = createModuleLogger('bootstrap_runtime', {
    host: config.app.host,
    port: config.app.port,
  });
  logger.info({ event: 'bootstrap_start', outcome: 'started' }, 'bootstrap start');

  const database = await initializeDatabase(config.database, overrides.databaseFactory);
  setDatabaseRuntime(database);

  try {
    await syncDatabase({
      sequelize: database.sequelize,
      config: config.database,
      env: config.app.env,
      rootDir: resolveBackendRootDir(process.cwd()),
    });

    const app = await createApp({ config, database });
    let server: http.Server | null = null;

    if (overrides.startListening !== false) {
      server = http.createServer(app);
      await new Promise<void>((resolve, reject) => {
        server?.once('error', reject);
        server?.listen(config.app.port, config.app.host, () => resolve());
      });
      logger.info(
        {
          event: 'bootstrap_ready',
          outcome: 'success',
          databaseEnabled: database.enabled,
        },
        'services ready',
      );
    }

    const dependencies: ApplicationDependencies = {
      config,
      database,
      app,
      server,
    };

    const shutdown = createGracefulShutdown(dependencies);
    shutdown.registerSignalHandlers();
    return dependencies;
  } catch (error) {
    if (database.enabled) {
      await database.close().catch(() => undefined);
    }
    throw error;
  }
}

export { resolveBackendRootDir };

