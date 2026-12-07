import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { ValidatedRequest } from '@/infrastructure/http/validateRequest';

export interface HttpRequestContext {
  requestIdentifier: string;
  currentTime: Date;
  ip: string;
  ipAddress: string;
  userAgent: string;
  deviceFingerprint: string | null;
  deviceContext: {
    ip: string;
    userAgent: string;
    deviceFingerprint: string | null;
  };
}

export type RequestContext = HttpRequestContext;

interface ContextHeaders {
  'x-request-id'?: string;
  'x-device-fingerprint'?: string;
}

export function attachRequestContext(): RequestHandler {
  return (req, res, next) => {
    const validated = res.locals.validatedRequest as ValidatedRequest<unknown, ContextHeaders> | undefined;
    const currentTime = new Date();
    const ip = req.ip ?? '';
    const userAgent = req.get('user-agent') ?? '';
    const headers = validated?.headers ?? {};
    const requestIdentifier = headers['x-request-id'] ?? req.get('x-request-id') ?? req.requestId ?? randomUUID();
    const deviceFingerprint = headers['x-device-fingerprint'] ?? req.get('x-device-fingerprint') ?? null;

    res.locals.requestContext = {
      requestIdentifier,
      currentTime,
      ip,
      ipAddress: ip,
      userAgent,
      deviceFingerprint,
      deviceContext: { ip, userAgent, deviceFingerprint },
    } satisfies HttpRequestContext;

    next();
  };
}

