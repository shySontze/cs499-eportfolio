import { createModuleLogger } from '@/infrastructure/logging';
import { bootstrapApplication } from '@/infrastructure/runtime/startServer';

async function main(): Promise<void> {
  const dependencies = await bootstrapApplication();
  if (dependencies.server) {
    createModuleLogger('process_runtime').info(
      {
        event: 'server_listening',
        outcome: 'success',
        host: dependencies.config.app.host,
        port: dependencies.config.app.port,
      },
      'server is running',
    );
  }
}

void main().catch((error) => {
  createModuleLogger('process_runtime').error(
    {
      err: error instanceof Error ? error : new Error('Unknown application start error'),
      event: 'application_start',
      outcome: 'failure',
    },
    'application failed to start',
  );
  process.exitCode = 1;
});

