import type express from 'express';
import type { RuntimeEnvironment } from '@/infrastructure/env/schema';

export const PRODUCTION_PROXY_HOPS = 2;

export type ClientIpTrustPolicy =
  | { mode: 'direct'; trustProxy: false }
  | { mode: 'cloudfront_alb'; trustProxy: number };

export function resolveClientIpTrustPolicy(
  env: RuntimeEnvironment,
): ClientIpTrustPolicy {
  if (env === 'production' || env === 'staging') {
    return {
      mode: 'cloudfront_alb',
      trustProxy: PRODUCTION_PROXY_HOPS,
    };
  }

  return {
    mode: 'direct',
    trustProxy: false,
  };
}

export function configureClientIpProvenance(
  app: express.Express,
  env: RuntimeEnvironment,
): ClientIpTrustPolicy {
  const policy = resolveClientIpTrustPolicy(env);
  app.set('trust proxy', policy.trustProxy);
  return policy;
}

