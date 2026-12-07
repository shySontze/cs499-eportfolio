import type express from 'express';
import type { Server } from 'node:http';
import type { InfrastructureConfig } from '@/infrastructure/env/schema';
import type { DatabaseRuntime } from '@/infrastructure/database/sequelize';

export interface ApplicationDependencies {
  config: InfrastructureConfig;
  database: DatabaseRuntime;
  app: express.Express;
  server: Server | null;
}

