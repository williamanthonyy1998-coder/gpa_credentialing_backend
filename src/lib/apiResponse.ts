import { Response } from 'express';
import { ZodError } from 'zod';
import { AppError, ErrorCode } from './errors';
import { isProductionRuntime } from './runtimeSecurity';

export function sendSuccess(
  res: Response,
  data: unknown,
  options?: { status?: number; message?: string; meta?: Record<string, unknown> }
) {
  const status = options?.status ?? 200;
  return res.status(status).json({
    success: true,
    data,
    message: options?.message || 'Operation completed successfully',
    ...(options?.meta ? { meta: options.meta } : {})
  });
}

export function sendNoContent(res: Response) {
  return res.status(204).end();
}

export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details?: unknown
) {
  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {})
    }
  });
}

export function handleRouteError(err: unknown, res: Response) {
  if (err instanceof ZodError) {
    return sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'Invalid request',
      err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    );
  }

  if (err instanceof AppError) {
    return sendError(res, err.status, err.code, err.message, err.details);
  }

  const anyErr = err as { status?: number; code?: string; message?: string };
  if (anyErr?.status && anyErr?.message) {
    const code = (anyErr.code as ErrorCode) || 'INTERNAL_ERROR';
    return sendError(res, anyErr.status, code, anyErr.message);
  }

  if (anyErr?.code === 'P2002') {
    return sendError(res, 409, 'CONFLICT', 'A record with this unique value already exists');
  }
  if (anyErr?.code === 'P2003') {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Referenced record does not exist or is still in use');
  }

  console.error(err);
  return sendError(
    res,
    500,
    'INTERNAL_ERROR',
    isProductionRuntime() ? 'Internal server error' : anyErr?.message || 'Internal server error'
  );
}
