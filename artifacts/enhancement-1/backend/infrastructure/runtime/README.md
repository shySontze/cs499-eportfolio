# Runtime Infrastructure

Coordinates application bootstrapping and graceful termination:
- `startServer.ts`: Assembles configuration, logger, database, middleware, dynamic routes, and starts HTTP server
- `dependencyContainer.ts`: Defines `ApplicationDependencies` container
- `gracefulShutdown.ts`: Cleanly handles SIGINT/SIGTERM by draining connections and closing resources

