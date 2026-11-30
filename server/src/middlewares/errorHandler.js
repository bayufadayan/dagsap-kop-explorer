import { AppError } from '../shared/AppError.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Payload request terlalu besar' },
      meta: { request_id: res.locals.requestId },
    });
  }
  if (error.name === 'ZodError') {
    return res.status(422).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Data tidak valid',
        details: error.issues,
      },
      meta: { request_id: res.locals.requestId },
    });
  }
  const status =
    error instanceof AppError
      ? error.status
      : error.type === 'entity.parse.failed'
        ? 400
        : 500;
  if (status === 500) console.error(`[${res.locals.requestId}]`, error);
  return res.status(status).json({
    success: false,
    error: {
      code: status === 400 ? 'INVALID_JSON' : error.code || 'INTERNAL_ERROR',
      message: status === 500 ? 'Terjadi kesalahan server' : error.message,
    },
    meta: { request_id: res.locals.requestId },
  });
}
