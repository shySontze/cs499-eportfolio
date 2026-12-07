import { Router, Request, Response } from 'express';
import type { DynamicRoute } from '@/infrastructure/http/dynamicRoutes';
import { AudienceModel } from '@/models/audience.model';
import { CampaignAudienceModel } from '@/models/campaignAudience.model';
import { CampaignModel } from '@/models/campaign.model';
import {
  evaluateCampaignEligibility,
  generateRecipientsCsv,
} from '@/poc/exportRecipients';

export const route: DynamicRoute = {
  path: '/api/campaigns',
  createRouter: () => {
    const router = Router();

    // GET /api/campaigns
    router.get('/', async (_req: Request, res: Response) => {
      try {
        const campaigns = await CampaignModel.findAll({
          include: [
            {
              model: CampaignAudienceModel,
              as: 'campaignAudiences',
              include: [
                {
                  model: AudienceModel,
                  as: 'audience',
                  attributes: ['id', 'name'],
                },
              ],
            },
          ],
          order: [['createdAt', 'DESC']],
        });

        const formatted = campaigns.map((c: any) => {
          const links: any[] = c.campaignAudiences || [];
          const audiences = links
            .map((l) => l.audience)
            .filter(Boolean);
          const audienceIds = audiences.map((a: any) => a.id);

          return {
            id: c.id,
            name: c.name,
            audienceIds,
            audiences,
            createdAt: c.createdAt,
            updatedAt: c.updatedAt,
          };
        });

        return res.json({ campaigns: formatted });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'query_failed',
            message: err.message || 'Failed to list campaigns',
          },
        });
      }
    });

    // POST /api/campaigns
    router.post('/', async (req: Request, res: Response) => {
      try {
        const { name, audienceIds = [] } = req.body || {};

        if (!name || typeof name !== 'string' || name.trim() === '') {
          return res.status(400).json({
            error: {
              code: 'invalid_name',
              message: 'Campaign name is required',
            },
          });
        }

        if (!Array.isArray(audienceIds) || audienceIds.length === 0) {
          return res.status(400).json({
            error: {
              code: 'missing_audiences',
              message: 'At least one audience must be selected for the campaign',
            },
          });
        }

        const uniqueAudienceIds = Array.from(
          new Set(audienceIds.filter((id) => typeof id === 'string' && id.trim() !== '')),
        );

        if (uniqueAudienceIds.length === 0) {
          return res.status(400).json({
            error: {
              code: 'missing_audiences',
              message: 'At least one valid audience ID is required',
            },
          });
        }

        // Verify audiences exist
        const existing = await AudienceModel.findAll({
          where: { id: uniqueAudienceIds },
          attributes: ['id'],
        });

        const existingIds = new Set(existing.map((a) => a.id));
        const missing = uniqueAudienceIds.filter((id) => !existingIds.has(id));

        if (missing.length > 0) {
          return res.status(400).json({
            error: {
              code: 'invalid_audience_ids',
              message: `One or more selected audiences do not exist: ${missing.join(', ')}`,
            },
          });
        }

        const campaign = await CampaignModel.create({
          name: name.trim(),
        });

        await CampaignAudienceModel.bulkCreate(
          uniqueAudienceIds.map((audienceId) => ({
            campaignId: campaign.id,
            audienceId,
          })),
        );

        return res.status(201).json({
          campaign: {
            id: campaign.id,
            name: campaign.name,
            audienceIds: uniqueAudienceIds,
            createdAt: campaign.createdAt,
            updatedAt: campaign.updatedAt,
          },
        });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'create_failed',
            message: err.message || 'Failed to create campaign',
          },
        });
      }
    });

    // GET /api/campaigns/:id/preview
    router.get('/:id/preview', async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const campaign = await CampaignModel.findByPk(id);
        if (!campaign) {
          return res.status(404).json({
            error: {
              code: 'not_found',
              message: 'Campaign not found',
            },
          });
        }

        const preview = await evaluateCampaignEligibility(campaign.id);
        return res.json(preview);
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'preview_failed',
            message: err.message || 'Failed to evaluate campaign preview',
          },
        });
      }
    });

    // GET /api/campaigns/:id/export.csv
    router.get('/:id/export.csv', async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const campaign = await CampaignModel.findByPk(id);
        if (!campaign) {
          return res.status(404).json({
            error: {
              code: 'not_found',
              message: 'Campaign not found',
            },
          });
        }

        const preview = await evaluateCampaignEligibility(campaign.id);

        if (preview.eligibleCount === 0) {
          return res.status(400).json({
            error: {
              code: 'no_eligible_recipients',
              message: 'Campaign has no eligible recipients to export',
            },
          });
        }

        const csvData = generateRecipientsCsv(preview.recipients);
        const safeName = campaign.name.replace(/[^a-zA-Z0-9_-]/g, '_');

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="campaign-${safeName}-recipients.csv"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.status(200).send(csvData);
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'export_failed',
            message: err.message || 'Failed to export recipients CSV',
          },
        });
      }
    });

    return router;
  },
};
