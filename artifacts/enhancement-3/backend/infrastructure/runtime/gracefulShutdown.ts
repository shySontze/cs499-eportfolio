import type { Server } from 'node:http';
import { createModuleLogger } from '@/infrastructure/logging';
import type { ApplicationDependencies } from '@/infrastructure/runtime/dependencyContainer';

export function closeServer(server: Server | null): Promise<void> {
  if (!server) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

export function createGracefulShutdown(
  dependencies: Pick<ApplicationDependencies, 'server' | 'database'>,
) {
  let shuttingDown = false;
  const logger = createModuleLogger('bootstrap_shutdown');

  const shutdown = async (): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    try {
      await closeServer(dependencies.server);
    } finally {
      await dependencies.database.close();
    }
  };

  const registerSignalHandlers = (): void => {
    const handleSignal = (signal: NodeJS.Signals) => {
      void shutdown()
        .then(() => {
          logger.info({ event: 'shutdown', outcome: 'success', signal }, 'shutdown completed');
          process.exitCode = 0;
        })
        .catch((error) => {
          logger.error(
            {
              err: error instanceof Error ? error : new Error('Unknown shutdown error'),
              event: 'shutdown',
              outcome: 'failure',
              signal,
            },
            'shutdown failed',
          );
          process.exitCode = 1;
        });
    };

    process.once('SIGINT', handleSignal);
    process.once('SIGTERM', handleSignal);
  };

  return {
    shutdown,
    registerSignalHandlers,
  };
}

