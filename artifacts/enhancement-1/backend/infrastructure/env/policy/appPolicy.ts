import type { RuntimeEnvironment } from '@/infrastructure/env/schema';

export interface AppPolicy {
  port: number;
  host: string;
  logLevel: string;
  debugLogScopes: string[];
  debugLogExcludeScopes: string[];
  frontendBaseUrl?: string;
}

export function getAppPolicy(env: RuntimeEnvironment): AppPolicy {
  return {
    port: 3000,
    host: env === 'local' || env === 'test' ? '127.0.0.1' : '0.0.0.0',
    logLevel: 'info',
    debugLogScopes: [],
    debugLogExcludeScopes: [],
    frontendBaseUrl: env === 'local' || env === 'test' ? 'http://localhost:5173' : undefined,
  };
}
