import { Router, Request, Response } from 'express';
import type { DynamicRoute } from '@/infrastructure/http/dynamicRoutes';
import { AudienceModel } from '@/models/audience.model';
import { AudienceMemberModel } from '@/models/audienceMember.model';
import { createAudience, updateAudience } from '@/services/audienceService';
import { WorkflowInputError } from '@/services/workflowValidation';

export const route: DynamicRoute = {
  path: '/api/audiences',
  createRouter: () => {
    const router = Router();

    // GET /api/audiences
    router.get('/', async (_req: Request, res: Response) => {
      try {
        const audiences = await AudienceModel.findAll({
          include: [
            {
              model: AudienceMemberModel,
              as: 'members',
              attributes: ['businessId'],
            },
          ],
          order: [['createdAt', 'DESC']],
        });

        const formatted = audiences.map((a: any) => {
          const members: AudienceMemberModel[] = a.members || [];
          const businessIds = members.map((m) => m.businessId);
          return {
            id: a.id,
            name: a.name,
            memberCount: businessIds.length,
            businessIds,
            createdAt: a.createdAt,
            updatedAt: a.updatedAt,
          };
        });

        return res.json({ audiences: formatted });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'query_failed',
            message: err.message || 'Failed to list audiences',
          },
        });
      }
    });

    // HTTP adaptation only; validation and multi-table writes belong to the service.
    router.post('/', async (req: Request, res: Response) => {
      try {
        const audience = await createAudience(req.body ?? {});
        return res.status(201).json({ audience });
      } catch (err: unknown) {
        if (err instanceof WorkflowInputError) return res.status(400).json({ error: { code: err.code, message: err.message } });
        return res.status(500).json({ error: { code: 'create_failed', message: 'Failed to create audience' } });
      }
    });

    router.patch('/:id', async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const audience = await updateAudience(id, req.body ?? {});
        return res.json({ audience });
      } catch (err: unknown) {
        if (err instanceof WorkflowInputError) return res.status(err.code === 'not_found' ? 404 : 400).json({ error: { code: err.code, message: err.message } });
        return res.status(500).json({ error: { code: 'update_failed', message: 'Failed to update audience' } });
      }
    });

    return router;
  },
};
