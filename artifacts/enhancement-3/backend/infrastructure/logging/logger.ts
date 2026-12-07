import pino, { type DestinationStream, type Logger, type LoggerOptions } from 'pino';
import type { RuntimeEnvironment } from '@/infrastructure/env/schema';
import type { MessageLogger, ScopedLogger } from '@/infrastructure/logging/types';

const SERVICE_NAME = 'outreach-backend';
const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'headers.authorization',
  'headers.cookie',
  'authorization',
  'cookie',
  'password',
  '*.password',
  'token',
  '*.token',
  'accessToken',
  '*.accessToken',
  'refreshToken',
  '*.refreshToken',
  'clientSecret',
  '*.clientSecret',
];

let rootLogger: Logger | null = null;
let activeDebugScopes: string[] | null = null;
let activeDebugExcludeScopes: string[] | null = null;

export interface RootLoggerConfig {
  env: RuntimeEnvironment;
  level: string;
  enabled?: boolean;
  serviceName?: string;
  stream?: DestinationStream;
  debugScopes?: string[];
  debugExcludeScopes?: string[];
}

function resolveRuntimeEnvironment(): RuntimeEnvironment {
  if (process.execArgv.includes('--test') || process.env.npm_lifecycle_event === 'test' || process.env.NODE_ENV === 'test') {
    return 'test';
  }

  const raw = process.env.APP_ENV ?? process.env.ENV ?? process.env.NODE_ENV ?? 'local';
  if (raw === 'test') {
    return 'test';
  }
  if (raw === 'staging' || raw === 'stg') {
    return 'staging';
  }
  if (raw === 'production' || raw === 'prod' || raw === 'prd') {
    return 'production';
  }
  return 'local';
}

function shouldEnableLogger(config: RootLoggerConfig): boolean {
  if (config.enabled !== undefined) {
    return config.enabled;
  }
  return config.env !== 'test';
}

function buildLoggerOptions(config: RootLoggerConfig): LoggerOptions {
  const options: LoggerOptions = {
    enabled: shouldEnableLogger(config),
    level: config.level,
    base: {
      service: config.serviceName ?? SERVICE_NAME,
      env: config.env,
    },
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
    serializers: {
      err: pino.stdSerializers.err,
    },
  };

  if (config.env === 'local' && !config.stream) {
    options.transport = {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
        errorLikeObjectKeys: ['err'],
        messageFormat: '{msg}',
      },
    };
  }

  return options;
}

export function createRootLogger(config: RootLoggerConfig): Logger {
  const options = buildLoggerOptions(config);
  return config.stream ? pino(options, config.stream) : pino(options);
}

export function configureRootLogger(config: RootLoggerConfig): Logger {
  activeDebugScopes = config.debugScopes ?? null;
  activeDebugExcludeScopes = config.debugExcludeScopes ?? null;
  rootLogger = createRootLogger(config);
  return rootLogger;
}

export function getLogger(): Logger {
  if (!rootLogger) {
    rootLogger = createRootLogger({
      env: resolveRuntimeEnvironment(),
      level: process.env.LOG_LEVEL ?? 'info',
    });
  }

  return rootLogger;
}

export function createModuleLogger(source: string, bindings: Record<string, unknown> = {}): Logger {
  return getLogger().child({ source, ...bindings });
}

function parseDebugScopes(raw?: string): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function matchesScope(pattern: string, scope: string): boolean {
  if (pattern === '*' || pattern === scope) {
    return true;
  }
  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  const regex = new RegExp(`^${escaped}$`);
  return regex.test(scope);
}

export function isScopeDebugEnabled(scope: string, customScopes?: string[], customExcludeScopes?: string[]): boolean {
  const scopes = customScopes ?? activeDebugScopes ?? parseDebugScopes(process.env.LOG_DEBUG);
  const excludeScopes = customExcludeScopes ?? activeDebugExcludeScopes ?? parseDebugScopes(process.env.LOG_DEBUG_EXCLUDE);
  return scopes.some((pattern) => matchesScope(pattern, scope)) &&
    !excludeScopes.some((pattern) => matchesScope(pattern, scope));
}

function writeStructuredMessage(
  logger: Logger,
  level: 'debug' | 'info' | 'warn' | 'error',
  messageOrData: string | Record<string, unknown> | Error,
  maybeDataOrMessage?: Record<string, unknown> | string | Error,
): void {
  if (typeof messageOrData === 'string') {
    const message = messageOrData;
    if (maybeDataOrMessage !== undefined && maybeDataOrMessage !== null) {
      if (maybeDataOrMessage instanceof Error) {
        logger[level]({ err: maybeDataOrMessage }, message);
      } else if (typeof maybeDataOrMessage === 'object' && Object.keys(maybeDataOrMessage).length > 0) {
        logger[level](maybeDataOrMessage, message);
      } else {
        logger[level](message);
      }
    } else {
      logger[level](message);
    }
  } else if (messageOrData instanceof Error) {
    const message = typeof maybeDataOrMessage === 'string' ? maybeDataOrMessage : messageOrData.message;
    logger[level]({ err: messageOrData }, message);
  } else if (typeof messageOrData === 'object' && messageOrData !== null) {
    const message = typeof maybeDataOrMessage === 'string' ? maybeDataOrMessage : undefined;
    if (message) {
      logger[level](messageOrData, message);
    } else {
      logger[level](messageOrData);
    }
  }
}

export function createMessageLogger(source: string, bindings: Record<string, unknown> = {}): MessageLogger {
  const logger = createModuleLogger(source, bindings);

  return {
    info(message, data) {
      writeStructuredMessage(logger, 'info', message, data);
    },
    warn(message, data) {
      writeStructuredMessage(logger, 'warn', message, data);
    },
    error(message, data) {
      writeStructuredMessage(logger, 'error', message, data);
    },
  };
}

export function createScopedLogger(scope: string, bindings: Record<string, unknown> = {}): ScopedLogger {
  const child = getLogger().child({ scope, ...bindings }, { level: 'debug' });

  return {
    debug(messageOrData: string | Record<string, unknown>, maybeDataOrMessage?: Record<string, unknown> | string) {
      if (!isScopeDebugEnabled(scope)) {
        return;
      }
      writeStructuredMessage(child, 'debug', messageOrData, maybeDataOrMessage);
    },
    info(messageOrData: string | Record<string, unknown>, maybeDataOrMessage?: Record<string, unknown> | string) {
      writeStructuredMessage(child, 'info', messageOrData, maybeDataOrMessage);
    },
    warn(messageOrData: string | Record<string, unknown>, maybeDataOrMessage?: Record<string, unknown> | string) {
      writeStructuredMessage(child, 'warn', messageOrData, maybeDataOrMessage);
    },
    error(messageOrData: string | Record<string, unknown> | Error, maybeDataOrMessage?: Record<string, unknown> | string | Error) {
      writeStructuredMessage(child, 'error', messageOrData, maybeDataOrMessage);
    },
  };
}

export function resetRootLoggerForTests(): void {
  rootLogger = null;
  activeDebugScopes = null;
  activeDebugExcludeScopes = null;
}

