import { Router, Request, Response } from 'express';
import { Op, Sequelize } from 'sequelize';
import type { DynamicRoute } from '@/infrastructure/http/dynamicRoutes';
import { BusinessModel } from '@/models/business.model';
import {
  isValidEmail,
  normalizeEmail,
  normalizeName,
  normalizePhone,
  normalizeWebsite,
} from '@/poc/matchBusiness';

export const route: DynamicRoute = {
  path: '/api/businesses',
  createRouter: () => {
    const router = Router();

    // GET /api/businesses
    router.get('/', async (req: Request, res: Response) => {
      try {
        const {
          search,
          qualification,
          archived,
          page = '1',
          pageSize = '20',
          limit,
        } = req.query;

        const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
        const limitNum = Math.max(
          1,
          Math.min(100, parseInt(String(limit || pageSize), 10) || 20),
        );
        const offset = (pageNum - 1) * limitNum;

        const where: any = {};

        // Archived filter
        if (archived === 'true') {
          where.archived = true;
        } else if (archived === 'all') {
          // No archived filter
        } else {
          // Default: active only
          where.archived = false;
        }

        // Qualification filter
        if (
          qualification &&
          qualification !== 'all' &&
          ['eligible', 'ineligible', 'unresolved'].includes(String(qualification))
        ) {
          where.qualification = String(qualification);
        }

        // Search filter
        if (search && String(search).trim() !== '') {
          const term = `%${String(search).trim().toLowerCase()}%`;
          where[Op.or] = [
            Sequelize.where(
              Sequelize.fn('lower', Sequelize.col('name')),
              { [Op.like]: term },
            ),
            Sequelize.where(
              Sequelize.fn('lower', Sequelize.fn('coalesce', Sequelize.col('phone'), '')),
              { [Op.like]: term },
            ),
            Sequelize.where(
              Sequelize.fn('lower', Sequelize.fn('coalesce', Sequelize.col('email'), '')),
              { [Op.like]: term },
            ),
          ];
        }

        const { count, rows } = await BusinessModel.findAndCountAll({
          where,
          order: [['createdAt', 'DESC']],
          limit: limitNum,
          offset,
        });

        return res.json({
          items: rows,
          total: count,
          page: pageNum,
          pageSize: limitNum,
          totalPages: Math.ceil(count / limitNum),
        });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'query_failed',
            message: err.message || 'Failed to query businesses',
          },
        });
      }
    });

    // GET /api/businesses/:id
    router.get('/:id', async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const business = await BusinessModel.findByPk(id);
        if (!business) {
          return res.status(404).json({
            error: {
              code: 'not_found',
              message: 'Business not found',
            },
          });
        }
        return res.json({ business });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'query_failed',
            message: err.message || 'Failed to get business',
          },
        });
      }
    });

    // PATCH /api/businesses/:id
    router.patch('/:id', async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const business = await BusinessModel.findByPk(id);
        if (!business) {
          return res.status(404).json({
            error: {
              code: 'not_found',
              message: 'Business not found',
            },
          });
        }

        const updates = req.body;

        if (updates.name !== undefined) {
          if (typeof updates.name !== 'string' || updates.name.trim() === '') {
            return res.status(400).json({
              error: {
                code: 'invalid_name',
                message: 'Name cannot be empty',
              },
            });
          }
          business.name = updates.name.trim();
          business.normalizedName = normalizeName(business.name);
        }

        if (updates.phone !== undefined) {
          business.phone = updates.phone ? String(updates.phone).trim() : null;
          business.normalizedPhone = normalizePhone(business.phone);
        }

        if (updates.website !== undefined) {
          business.website = updates.website ? String(updates.website).trim() : null;
          business.normalizedWebsite = normalizeWebsite(business.website);
        }

        if (updates.email !== undefined) {
          if (updates.email && String(updates.email).trim() !== '') {
            const trimmedEmail = String(updates.email).trim();
            if (!isValidEmail(trimmedEmail)) {
              return res.status(400).json({
                error: {
                  code: 'invalid_email',
                  message: 'Invalid email address',
                },
              });
            }
            business.email = trimmedEmail;
            business.normalizedEmail = normalizeEmail(trimmedEmail);
          } else {
            business.email = null;
            business.normalizedEmail = null;
          }
        }

        if (updates.category !== undefined) {
          if (!['auto_detailing', 'other', 'unknown'].includes(updates.category)) {
            return res.status(400).json({
              error: {
                code: 'invalid_category',
                message: 'Category must be auto_detailing, other, or unknown',
              },
            });
          }
          business.category = updates.category;
        }

        if (updates.city !== undefined) {
          business.city = updates.city ? String(updates.city).trim() : null;
        }

        if (updates.state !== undefined) {
          business.state = updates.state ? String(updates.state).trim() : null;
        }

        if (updates.qualification !== undefined) {
          if (!['eligible', 'ineligible', 'unresolved'].includes(updates.qualification)) {
            return res.status(400).json({
              error: {
                code: 'invalid_qualification',
                message: 'Qualification must be eligible, ineligible, or unresolved',
              },
            });
          }
          business.qualification = updates.qualification;
        }

        if (updates.archived !== undefined) {
          business.archived = Boolean(updates.archived);
        }

        if (updates.dnc !== undefined) {
          business.dnc = Boolean(updates.dnc);
        }

        await business.save();
        return res.json({ business });
      } catch (err: any) {
        return res.status(500).json({
          error: {
            code: 'update_failed',
            message: err.message || 'Failed to update business',
          },
        });
      }
    });

    return router;
  },
};
