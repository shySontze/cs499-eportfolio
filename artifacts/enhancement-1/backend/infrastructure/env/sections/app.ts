import { getAppPolicy } from '@/infrastructure/env/policy';
import type { AppSectionConfig, RuntimeEnvironment } from '@/infrastructure/env/schema';
import {
  resolvePolicyNumber,
  resolvePolicyString,
  resolvePolicyStringArray,
} from '@/infrastructure/env/runtime/configUtils';

export function loadAppConfig(envSource: NodeJS.ProcessEnv, env: RuntimeEnvironment): AppSectionConfig {
  const policy = getAppPolicy(env);
  const frontendBaseUrl = envSource.FRONTEND_BASE_URL ?? envSource.FRONTEND_URL ?? envSource.FRONTEND_DOMAIN;

  return {
    env,
    port: resolvePolicyNumber(env, envSource, 'PORT', policy.port),
    host: resolvePolicyString(env, envSource, 'HOST', policy.host),
    logLevel: resolvePolicyString(env, envSource, 'LOG_LEVEL', policy.logLevel),
    debugLogScopes: resolvePolicyStringArray(env, envSource, 'LOG_DEBUG', policy.debugLogScopes ?? []),
    debugLogExcludeScopes: resolvePolicyStringArray(env, envSource, 'LOG_DEBUG_EXCLUDE', policy.debugLogExcludeScopes ?? []),
    frontendBaseUrl: resolvePolicyString(env, { ...envSource, FRONTEND_BASE_URL: frontendBaseUrl }, 'FRONTEND_BASE_URL', policy.frontendBaseUrl ?? ''),
    testSupportSecret: envSource.TEST_SUPPORT_SECRET,
  };
}

