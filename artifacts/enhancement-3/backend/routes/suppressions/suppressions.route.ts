import { Router, Request, Response } from 'express';
import type { DynamicRoute } from '@/infrastructure/http/dynamicRoutes';
import { EmailSuppressionModel } from '@/models/emailSuppression.model';
import { isValidEmail, normalizeEmail } from '@/poc/matchBusiness';

export const route: DynamicRoute = {
  path: '/api/suppressions',
  createRouter: () => {
    const router = Router();

    // GET /api/suppressions
    router.get('/', async (_req: Request, res: Response) => {
      try {
        const suppressions = await EmailSuppressionModel.findAll({
          order: [['createdAt', 'DESC']],
        });
        return res.json({ suppressions });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'query_failed',
            message: err.message || 'Failed to list suppressions',
          },
        });
      }
    });

    // POST /api/suppressions
    router.post('/', async (req: Request, res: Response) => {
      try {
        const { email, reason = 'manual_suppression' } = req.body || {};

        if (!email || typeof email !== 'string' || !isValidEmail(email)) {
          return res.status(400).json({
            error: {
              code: 'invalid_email',
              message: 'A valid email address is required for suppression',
            },
          });
        }

        const normalized = normalizeEmail(email)!;

        const [suppression, created] = await EmailSuppressionModel.findOrCreate({
          where: { email: normalized },
          defaults: {
            email: normalized,
            reason: String(reason),
          },
        });

        return res.status(created ? 201 : 200).json({
          success: true,
          email: normalized,
          suppression,
        });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'suppression_failed',
            message: err.message || 'Failed to record email suppression',
          },
        });
      }
    });

    // DELETE /api/suppressions
    router.delete('/', async (req: Request, res: Response) => {
      try {
        const rawEmail = req.body?.email || req.query?.email;

        if (!rawEmail || typeof rawEmail !== 'string') {
          return res.status(400).json({
            error: {
              code: 'missing_email',
              message: 'Email parameter is required to remove suppression',
            },
          });
        }

        const normalized = normalizeEmail(rawEmail);
        if (!normalized) {
          return res.status(400).json({
            error: {
              code: 'invalid_email',
              message: 'Invalid email address',
            },
          });
        }

        const deletedCount = await EmailSuppressionModel.destroy({
          where: { email: normalized },
        });

        return res.json({
          success: true,
          email: normalized,
          removedCount: deletedCount,
          notice: 'Unsuppress is an explicit local demo action only; do not misrepresent as verified opt-in.',
        });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'unsuppress_failed',
            message: err.message || 'Failed to remove suppression',
          },
        });
      }
    });

    return router;
  },
};

