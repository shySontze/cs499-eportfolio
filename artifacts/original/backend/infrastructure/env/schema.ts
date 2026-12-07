export type RuntimeEnvironment = 'local' | 'test' | 'staging' | 'production';

export interface AppSectionConfig {
  env: RuntimeEnvironment;
  port: number;
  host: string;
  logLevel: string;
  debugLogScopes?: string[];
  debugLogExcludeScopes?: string[];
  frontendBaseUrl?: string;
  testSupportSecret?: string;
}

export interface DatabaseSectionConfig {
  enabled: boolean;
  syncEnabled: boolean;
  syncAlter: boolean;
  dialect: 'postgres' | 'sqlite';
  storage?: string; // used for SQLite
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  ssl: boolean;
}

export interface InfrastructureConfig {
  app: AppSectionConfig;
  database: DatabaseSectionConfig;
}

export interface ParameterProvider {
  get(name: string): Promise<string | undefined>;
}

export interface LoadConfigDependencies {
  envSource?: NodeJS.ProcessEnv;
  parameterProvider?: ParameterProvider;
}

