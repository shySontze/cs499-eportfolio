import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bootstrapApplication } from '@/infrastructure/runtime/startServer';
import type { ApplicationDependencies } from '@/infrastructure/runtime/dependencyContainer';

test('Application bootstrapping and healthcheck dynamic route', async () => {
  const deps: ApplicationDependencies = await bootstrapApplication({
    startListening: false,
  });

  assert.ok(deps.app, 'Express app should be created');
  assert.ok(deps.database.enabled, 'Database should be enabled');

  // Query database
  if (deps.database.sequelize) {
    const [result] = await deps.database.sequelize.query('SELECT 1 + 1 AS solution');
    assert.ok(result, 'Database query should execute');
  }

  await deps.database.close();
});

