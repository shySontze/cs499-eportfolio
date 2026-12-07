export { attachRequestLogging, logUnhandledRequestError } from '@/infrastructure/logging/express';
export {
  configureRootLogger,
  createMessageLogger,
  createModuleLogger,
  createRootLogger,
  createScopedLogger,
  getLogger,
  isScopeDebugEnabled,
  matchesScope,
  resetRootLoggerForTests,
} from '@/infrastructure/logging/logger';
export type { AppLogger, MessageLogger, ScopedLogger } from '@/infrastructure/logging/types';

