import { Router, Request, Response } from 'express';
import type { DynamicRoute } from '@/infrastructure/http/dynamicRoutes';
import { AudienceModel } from '@/models/audience.model';
import { CampaignAudienceModel } from '@/models/campaignAudience.model';
import { createCampaign } from '@/services/campaignService';
import { WorkflowInputError } from '@/services/workflowValidation';
import { CampaignModel } from '@/models/campaign.model';
import { CampaignExportModel } from '@/models/campaignExport.model';
import { createCampaignExport, listCampaignExports, EmptyCampaignExportError } from '@/services/campaignExportService';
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

    router.post('/', async (req: Request, res: Response) => {
      try {
        const campaign = await createCampaign(req.body ?? {});
        return res.status(201).json({ campaign });
      } catch (err: unknown) {
        if (err instanceof WorkflowInputError) return res.status(400).json({ error: { code: err.code, message: err.message } });
        return res.status(500).json({ error: { code: 'create_failed', message: 'Failed to create campaign' } });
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

        const result = await createCampaignExport(campaign.id);
        if (!result) return res.status(404).json({ error: { code: 'not_found', message: 'Campaign not found' } });
        const csvData = result.csvContent;
        res.setHeader('X-Export-Snapshot-Id', result.snapshot.id);
        const safeName = campaign.name.replace(/[^a-zA-Z0-9_-]/g, '_');

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="campaign-${safeName}-recipients.csv"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.status(200).send(csvData);
      } catch (err: any) {
        if (err instanceof EmptyCampaignExportError) return res.status(400).json({ error: { code: 'no_eligible_recipients', message: err.message } });
        return res.status(500).json({
          error: {
            code: 'export_failed',
            message: err.message || 'Failed to export recipients CSV',
          },
        });
      }
    });

    // Historical snapshots remain unchanged when current eligibility or business data changes.
    router.get('/:id/exports', async (req: Request, res: Response) => {
      try {
        const id = String(req.params.id);
        if (!await CampaignModel.findByPk(id)) return res.status(404).json({ error: { code: 'not_found', message: 'Campaign not found' } });
        return res.json({ exports: await listCampaignExports(id) });
      } catch {
        return res.status(500).json({ error: { code: 'query_failed', message: 'Failed to list exports' } });
      }
    });

    router.get('/:id/exports/:exportId.csv', async (req: Request, res: Response) => {
      try {
        const snapshot = await CampaignExportModel.findOne({ where: { id: String(req.params.exportId), campaignId: String(req.params.id) } });
        if (!snapshot) return res.status(404).json({ error: { code: 'not_found', message: 'Export snapshot not found' } });
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="campaign-export-${snapshot.id}.csv"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.status(200).send(snapshot.csvContent);
      } catch {
        return res.status(500).json({ error: { code: 'query_failed', message: 'Failed to load export snapshot' } });
      }
    });

    return router;
  },
};
