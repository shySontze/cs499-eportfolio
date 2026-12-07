import type { ParameterProvider, RuntimeEnvironment } from '@/infrastructure/env/schema';

export function normalizeEnvironment(value?: string): RuntimeEnvironment {
  switch ((value ?? '').toLowerCase()) {
    case 'test':
      return 'test';
    case 'staging':
    case 'stage':
    case 'stg':
      return 'staging';
    case 'production':
    case 'prod':
    case 'prd':
      return 'production';
    case 'localtest':
    case 'development':
    case 'dev':
    case 'local':
    default:
      return 'local';
  }
}

export function isLocalLikeEnvironment(env: RuntimeEnvironment): boolean {
  return env === 'local' || env === 'test';
}

export function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }

  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

export function parseNumber(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function requireString(value: string | undefined, fieldName: string, enabled: boolean): string {
  if (!enabled) {
    return value ?? '';
  }

  if (!value) {
    throw new Error(`Missing required infrastructure config: ${fieldName}`);
  }

  return value;
}

export function resolvePolicyBoolean(
  env: RuntimeEnvironment,
  envSource: NodeJS.ProcessEnv,
  envKey: string,
  fallback: boolean,
): boolean {
  if (isLocalLikeEnvironment(env)) {
    return parseBoolean(envSource[envKey], fallback);
  }

  return fallback;
}

export function resolvePolicyNumber(
  env: RuntimeEnvironment,
  envSource: NodeJS.ProcessEnv,
  envKey: string,
  fallback: number,
): number {
  if (isLocalLikeEnvironment(env)) {
    return parseNumber(envSource[envKey], fallback);
  }

  return fallback;
}

export function resolvePolicyString(
  env: RuntimeEnvironment,
  envSource: NodeJS.ProcessEnv,
  envKey: string,
  fallback: string,
): string {
  if (isLocalLikeEnvironment(env)) {
    return envSource[envKey] ?? fallback;
  }

  return fallback;
}

export function parseStringArray(value: string | undefined, fallback: string[]): string[] {
  if (!value) {
    return fallback;
  }

  const parsed = value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  return parsed.length > 0 ? parsed : fallback;
}

export function resolvePolicyStringArray(
  env: RuntimeEnvironment,
  envSource: NodeJS.ProcessEnv,
  envKey: string,
  fallback: string[],
): string[] {
  if (isLocalLikeEnvironment(env)) {
    return parseStringArray(envSource[envKey], fallback);
  }

  return fallback;
}

