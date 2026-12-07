# Infrastructure Subsystem

## Overview
This directory contains reusable, domain-agnostic backend runtime infrastructure:

- `database/`: Sequelize ORM initialization, dialect setup (SQLite / PostgreSQL), model discovery, and schema sync.
- `env/`: Policy-driven environment configuration, dotenv loading, validation, and schema definitions.
- `http/`: Dynamic route loader (`loadDynamicRoutes`), request context injection, Zod request validator, and client IP provenance.
- `logging/`: Structured JSON logging powered by Pino, request logging middleware with correlation IDs, and credential redaction.
- `runtime/`: Server bootstrapping (`bootstrapApplication`), dependency injection container, and graceful shutdown handling.

## Dynamic Route Loading
The dynamic route system scans all `routes` directories under `backend/` for files named `route.ts` or `*.route.ts` that export:
```ts
export const route: DynamicRoute = {
  path: '/api/your-endpoint',
  createRouter: (deps) => {
    const router = Router();
    // register handlers
    return router;
  }
};
```

