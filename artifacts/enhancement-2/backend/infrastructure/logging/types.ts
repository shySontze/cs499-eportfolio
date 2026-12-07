import type { Logger } from 'pino';

export type AppLogger = Logger;

export interface MessageLogger {
  info(message: string, data?: Record<string, unknown>): void;
  warn(message: string, data?: Record<string, unknown>): void;
  error(message: string, data?: Record<string, unknown>): void;
}

export interface ScopedLogger {
  debug(message: string, data?: Record<string, unknown>): void;
  debug(data: Record<string, unknown>, message?: string): void;
  info(message: string, data?: Record<string, unknown>): void;
  info(data: Record<string, unknown>, message?: string): void;
  warn(message: string, data?: Record<string, unknown>): void;
  warn(data: Record<string, unknown>, message?: string): void;
  error(message: string, data?: Record<string, unknown>): void;
  error(data: Record<string, unknown>, message?: string): void;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      correlationId: string;
      log: Logger;
    }
  }
}

export {};

