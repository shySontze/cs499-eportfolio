# Environment Configuration Infrastructure

Provides typed, modular, policy-driven configuration management:
- Loads `.env` via `dotenvProvider`
- Schema-validated configuration sections (`app`, `database`)
- Environment policy resolution (`local`, `test`, `staging`, `production`)
- Centralized singleton access via `configAccessor`

