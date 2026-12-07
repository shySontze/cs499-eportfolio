import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import type { DynamicRoute } from '@/infrastructure/http/dynamicRoutes';
import { processCsvImport, ImportValidationError } from '@/poc/importCsv';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB
  },
});

export const route: DynamicRoute = {
  path: '/api/imports',
  createRouter: (deps) => {
    const router = Router();

    router.post(
      '/',
      (req: Request, res: Response, next: NextFunction) => {
        upload.single('file')(req, res, (err: any) => {
          if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
              return res.status(400).json({
                error: {
                  code: 'file_too_large',
                  message: 'Uploaded file exceeds maximum limit of 2 MB',
                },
              });
            }
            return res.status(400).json({
              error: {
                code: 'upload_error',
                message: err.message,
              },
            });
          }
          if (err) {
            return res.status(400).json({
              error: {
                code: 'upload_error',
                message: err.message || 'Error uploading file',
              },
            });
          }
          next();
        });
      },
      async (req: Request, res: Response) => {
        try {
          if (!req.file) {
            return res.status(400).json({
              error: {
                code: 'missing_file',
                message: 'A multipart file field named "file" is required',
              },
            });
          }

          if (!deps.database.sequelize) {
            return res.status(500).json({
              error: {
                code: 'database_unavailable',
                message: 'Database is not initialized',
              },
            });
          }

          const result = await processCsvImport(
            deps.database.sequelize,
            req.file.originalname,
            req.file.buffer,
          );

          return res.status(200).json(result);
        } catch (err: any) {
          if (err instanceof ImportValidationError) {
            return res.status(400).json({
              error: {
                code: err.code,
                message: err.message,
              },
            });
          }
          return res.status(500).json({
            error: {
              code: 'import_failed',
              message: err.message || 'An unexpected error occurred during import',
            },
          });
        }
      },
    );

    return router;
  },
};

