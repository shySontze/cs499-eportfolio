import { Router, Request, Response } from 'express';
import type { DynamicRoute } from '@/infrastructure/http/dynamicRoutes';
import { AudienceModel } from '@/models/audience.model';
import { AudienceMemberModel } from '@/models/audienceMember.model';
import { BusinessModel } from '@/models/business.model';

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

    // POST /api/audiences
    router.post('/', async (req: Request, res: Response) => {
      try {
        const { name, businessIds = [] } = req.body || {};

        if (!name || typeof name !== 'string' || name.trim() === '') {
          return res.status(400).json({
            error: {
              code: 'invalid_name',
              message: 'Audience name is required',
            },
          });
        }

        if (!Array.isArray(businessIds)) {
          return res.status(400).json({
            error: {
              code: 'invalid_business_ids',
              message: 'businessIds must be an array of IDs',
            },
          });
        }

        const uniqueBusinessIds = Array.from(
          new Set(businessIds.filter((id) => typeof id === 'string' && id.trim() !== '')),
        );

        if (uniqueBusinessIds.length > 0) {
          const existing = await BusinessModel.findAll({
            where: { id: uniqueBusinessIds },
            attributes: ['id'],
          });
          const existingIds = new Set(existing.map((b) => b.id));
          const missing = uniqueBusinessIds.filter((id) => !existingIds.has(id));

          if (missing.length > 0) {
            return res.status(400).json({
              error: {
                code: 'invalid_business_ids',
                message: `One or more selected business IDs do not exist: ${missing.join(', ')}`,
              },
            });
          }
        }

        const audience = await AudienceModel.create({
          name: name.trim(),
        });

        if (uniqueBusinessIds.length > 0) {
          await AudienceMemberModel.bulkCreate(
            uniqueBusinessIds.map((businessId) => ({
              audienceId: audience.id,
              businessId,
            })),
          );
        }

        return res.status(201).json({
          audience: {
            id: audience.id,
            name: audience.name,
            memberCount: uniqueBusinessIds.length,
            businessIds: uniqueBusinessIds,
            createdAt: audience.createdAt,
            updatedAt: audience.updatedAt,
          },
        });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'create_failed',
            message: err.message || 'Failed to create audience',
          },
        });
      }
    });

    // PATCH /api/audiences/:id
    router.patch('/:id', async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const audience = await AudienceModel.findByPk(id);
        if (!audience) {
          return res.status(404).json({
            error: {
              code: 'not_found',
              message: 'Audience not found',
            },
          });
        }

        const { name, businessIds } = req.body || {};

        if (name !== undefined) {
          if (typeof name !== 'string' || name.trim() === '') {
            return res.status(400).json({
              error: {
                code: 'invalid_name',
                message: 'Audience name cannot be empty',
              },
            });
          }
          audience.name = name.trim();
        }

        let updatedBusinessIds: string[] | null = null;

        if (businessIds !== undefined) {
          if (!Array.isArray(businessIds)) {
            return res.status(400).json({
              error: {
                code: 'invalid_business_ids',
                message: 'businessIds must be an array of IDs',
              },
            });
          }

          const uniqueBusinessIds = Array.from(
            new Set(businessIds.filter((id) => typeof id === 'string' && id.trim() !== '')),
          );

          if (uniqueBusinessIds.length > 0) {
            const existing = await BusinessModel.findAll({
              where: { id: uniqueBusinessIds },
              attributes: ['id'],
            });
            const existingIds = new Set(existing.map((b) => b.id));
            const missing = uniqueBusinessIds.filter((id) => !existingIds.has(id));

            if (missing.length > 0) {
              return res.status(400).json({
                error: {
                  code: 'invalid_business_ids',
                  message: `One or more selected business IDs do not exist: ${missing.join(', ')}`,
                },
              });
            }
          }

          // Replace members
          await AudienceMemberModel.destroy({
            where: { audienceId: audience.id },
          });

          if (uniqueBusinessIds.length > 0) {
            await AudienceMemberModel.bulkCreate(
              uniqueBusinessIds.map((businessId) => ({
                audienceId: audience.id,
                businessId,
              })),
            );
          }

          updatedBusinessIds = uniqueBusinessIds;
        }

        await audience.save();

        if (updatedBusinessIds === null) {
          const members = await AudienceMemberModel.findAll({
            where: { audienceId: audience.id },
            attributes: ['businessId'],
          });
          updatedBusinessIds = members.map((m) => m.businessId);
        }

        return res.json({
          audience: {
            id: audience.id,
            name: audience.name,
            memberCount: updatedBusinessIds.length,
            businessIds: updatedBusinessIds,
            createdAt: audience.createdAt,
            updatedAt: audience.updatedAt,
          },
        });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'update_failed',
            message: err.message || 'Failed to update audience',
          },
        });
      }
    });

    return router;
  },
};
