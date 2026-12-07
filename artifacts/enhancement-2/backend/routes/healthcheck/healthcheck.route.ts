import { Router } from 'express';
import type { DynamicRoute } from '@/infrastructure/http/dynamicRoutes';

export const route: DynamicRoute = {
  path: '/api/healthcheck',
  createRouter: (deps) => {
    const router = Router();

    router.get('/', (_req, res) => {
      res.json({
        success: true,
        dynamicRoutesLoaded: true,
        dbEnabled: deps.database.enabled,
        dialect: deps.config.database.dialect,
        environment: deps.config.app.env,
        timestamp: new Date().toISOString(),
      });
    });

    return router;
  },
};

