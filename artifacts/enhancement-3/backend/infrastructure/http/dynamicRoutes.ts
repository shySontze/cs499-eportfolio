import path from 'node:path';
import fs from 'node:fs/promises';
import { Router } from 'express';
import type express from 'express';
import type { ApplicationDependencies } from '@/infrastructure/runtime/dependencyContainer';
import { createModuleLogger } from '@/infrastructure/logging';

const logger = createModuleLogger('dynamic_routes');

export type DynamicRouteDependencies = Pick<ApplicationDependencies, 'config' | 'database'>;

export interface DynamicRoute {
  path: string;
  createRouter: (deps: DynamicRouteDependencies) => Router | Promise<Router>;
}

export async function loadDynamicRoutes(
  app: express.Express,
  dependencies: DynamicRouteDependencies,
  backendRoot: string
): Promise<void> {
  const routeDirectories: string[] = [];

  async function discover(directory: string, depth: number): Promise<void> {
    try {
      const entries = await fs.readdir(directory, { withFileTypes: true });

      for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        if (!entry.isDirectory()) continue;
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue;

        const fullPath = path.join(directory, entry.name);

        if (entry.name === 'routes') {
          routeDirectories.push(fullPath);
        } else if (depth < 2) {
          await discover(fullPath, depth + 1);
        }
      }
    } catch {
      // Ignore directories that cannot be read
    }
  }

  await discover(backendRoot, 0);

  const routeFiles = new Set<string>();

  for (const directory of routeDirectories) {
    try {
      const entries = await fs.readdir(directory, {
        recursive: true,
        withFileTypes: true,
      });

      for (const entry of entries) {
        if (!entry.isFile()) continue;
        if (entry.name !== 'route.ts' && !entry.name.endsWith('.route.ts')) continue;

        const parent = (entry as any).parentPath || (entry as any).path || directory;
        routeFiles.add(path.resolve(parent, entry.name));
      }
    } catch {
      // Ignore failures reading specific route directories
    }
  }

  for (const fullPath of [...routeFiles].sort()) {
    try {
      const module = await import(fullPath);
      const route: DynamicRoute = module.route;

      if (!route || !route.path || typeof route.createRouter !== 'function') {
        logger.warn({ file: fullPath }, 'Skipped invalid dynamic route');
        continue;
      }

      const router = await route.createRouter(dependencies);
      app.use(route.path, router);

      logger.info({ path: route.path, file: fullPath }, 'Loaded dynamic route');
    } catch (err) {
      logger.error({ file: fullPath, err }, 'Failed to load dynamic route');
    }
  }

  logger.info({
    directories: routeDirectories.length,
    files: routeFiles.size,
  }, 'Dynamic route discovery completed');
}

