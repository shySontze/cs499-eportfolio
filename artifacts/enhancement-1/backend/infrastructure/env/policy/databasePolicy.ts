import type { RuntimeEnvironment } from '@/infrastructure/env/schema';

export interface DatabasePolicy {
  enabled: boolean;
  syncEnabled: boolean;
  syncAlter: boolean;
  port: number;
  database: string;
  dialect: 'postgres' | 'sqlite';
  storage?: string;
  ssl: boolean;
}

export function getDatabasePolicy(env: RuntimeEnvironment): DatabasePolicy {
  const isCloud = env === 'staging' || env === 'production';

  return {
    enabled: true,
    syncEnabled: !isCloud,
    syncAlter: true,
    port: 5432,
    database: 'outreach',
    dialect: 'sqlite',
    storage: './data/app.sqlite',
    ssl: isCloud,
  };
}

