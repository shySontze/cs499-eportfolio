import crypto from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { createModuleLogger } from '@/infrastructure/logging/logger';

const REQUEST_ID_HEADER = 'x-request-id';
const CORRELATION_ID_HEADER = 'x-correlation-id';

function readHeaderValue(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string' && value.trim() !== '') {
    return value;
  }

  if (Array.isArray(value)) {
    const [first] = value;
    return typeof first === 'string' && first.trim() !== '' ? first : undefined;
  }

  return undefined;
}

function classifyOutcome(statusCode: number): 'success' | 'redirect' | 'client_error' | 'server_error' {
  if (statusCode >= 500) {
    return 'server_error';
  }
  if (statusCode >= 400) {
    return 'client_error';
  }
  if (statusCode >= 300) {
    return 'redirect';
  }
  return 'success';
}

export const attachRequestLogging = (): RequestHandler => {
  return (req, res, next) => {
    const requestId = readHeaderValue(req.headers[REQUEST_ID_HEADER]) ?? crypto.randomUUID();
    const correlationId = readHeaderValue(req.headers[CORRELATION_ID_HEADER]) ?? requestId;
    const startedAt = process.hrtime.bigint();

    req.requestId = requestId;
    req.correlationId = correlationId;
    req.log = createModuleLogger('http_request', {
      requestId,
      correlationId,
      method: req.method,
      path: req.path,
    });

    res.setHeader(REQUEST_ID_HEADER, requestId);
    res.setHeader(CORRELATION_ID_HEADER, correlationId);

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      req.log.info(
        {
          event: 'request_completed',
          outcome: classifyOutcome(res.statusCode),
          statusCode: res.statusCode,
          durationMs,
        },
        'request completed',
      );
    });

    next();
  };
};

export const logUnhandledRequestError: ErrorRequestHandler = (error, req, res, next) => {
  const logger =
    req.log ??
    createModuleLogger('http_request', {
      requestId: req.requestId ?? 'unknown',
      correlationId: req.correlationId ?? req.requestId ?? 'unknown',
      method: req.method,
      path: req.path,
    });

  logger.error(
    {
      err: error instanceof Error ? error : new Error('Unknown request error'),
      event: 'request_failed',
      outcome: 'error',
      statusCode: res.statusCode >= 400 ? res.statusCode : 500,
    },
    'request failed',
  );

  next(error);
};

