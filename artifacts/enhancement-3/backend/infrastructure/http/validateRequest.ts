import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

export interface ValidationIssue {
  field: string;
  message: string;
}

export type ValidationResult<T> =
  | { success: true; value: T }
  | { success: false; errors: ValidationIssue[] };

export interface RequestValueSchema<T> {
  parse(value: unknown): ValidationResult<T>;
}

export interface RequestValidator<
  TBody,
  THeaders,
  TQuery = unknown,
  TParams = unknown,
> {
  body?: RequestValueSchema<TBody>;
  headers?: RequestValueSchema<THeaders>;
  query?: RequestValueSchema<TQuery>;
  params?: RequestValueSchema<TParams>;
}

export interface ValidatedRequest<
  TBody = unknown,
  THeaders = unknown,
  TQuery = unknown,
  TParams = unknown,
> {
  body: TBody;
  headers: THeaders;
  query: TQuery;
  params: TParams;
}

type ZodRequestShape = {
  body?: unknown;
  headers?: unknown;
  query?: unknown;
  params?: unknown;
};

type LegacyValidator = RequestValidator<
  unknown,
  unknown,
  unknown,
  unknown
>;

export function validateRequest(
  schema: ZodType<ZodRequestShape> | LegacyValidator,
): RequestHandler {
  return (req, res, next) => {
    if (isZodSchema(schema)) {
      const result = schema.safeParse({
        body: req.body,
        headers: req.headers,
        query: req.query,
        params: req.params,
      });

      if (!result.success) {
        res.status(400).json({
          code: 'input_invalid',
          fieldErrors: result.error.issues.map((issue) => ({
            field: issue.path.join('.') || 'request',
            message: issue.message,
          })),
        });
        return;
      }

      res.locals.validatedRequest = result.data;
      next();
      return;
    }

    const bodyResult = schema.body
      ? schema.body.parse(req.body)
      : { success: true as const, value: undefined };

    const headersResult = schema.headers
      ? schema.headers.parse(req.headers)
      : { success: true as const, value: undefined };

    const queryResult = schema.query
      ? schema.query.parse(req.query)
      : { success: true as const, value: undefined };

    const paramsResult = schema.params
      ? schema.params.parse(req.params)
      : { success: true as const, value: undefined };

    if (
      !bodyResult.success ||
      !headersResult.success ||
      !queryResult.success ||
      !paramsResult.success
    ) {
      res.status(400).json({
        code: 'input_invalid',
        fieldErrors: [
          ...(bodyResult.success ? [] : bodyResult.errors),
          ...(headersResult.success ? [] : headersResult.errors),
          ...(queryResult.success ? [] : queryResult.errors),
          ...(paramsResult.success ? [] : paramsResult.errors),
        ],
      });
      return;
    }

    res.locals.validatedRequest = {
      body: bodyResult.value,
      headers: headersResult.value,
      query: queryResult.value,
      params: paramsResult.value,
    } satisfies ValidatedRequest;

    next();
  };
}

function isZodSchema(
  value: ZodType<ZodRequestShape> | LegacyValidator,
): value is ZodType<ZodRequestShape> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'safeParse' in value &&
    typeof (value as { safeParse?: unknown }).safeParse === 'function'
  );
}

