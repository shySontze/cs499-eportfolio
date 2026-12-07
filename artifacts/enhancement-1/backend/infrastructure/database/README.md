# Database Infrastructure

Provides Sequelize ORM lifecycle management:
- Dialect support for PostgreSQL and SQLite
- Connection lifecycle: `initializeDatabase`, `setDatabaseRuntime`, `getDatabaseRuntime`
- Automatic model discovery via `modelDiscovery.ts` (matching `*.model.ts`)
- Schema synchronization in development environments (`syncDatabase`)

