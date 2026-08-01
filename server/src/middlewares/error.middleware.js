import { AppError } from '#errors/app.error';
import multer from 'multer';

export const notFoundHandler = (req, res, next) => {
  next(new AppError('Route not found', 404));
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let data = err.data ?? null;

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File terlalu besar. Maksimal 5 MB.'
        : 'Upload file tidak valid.';
    data = { code: err.code, field: err.field || null };
  } else if (err.name === 'ZodError') {
    statusCode = 400;
    message = 'Validation Error';
    data = err.issues.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
  }
  // Biarkan err.errors untuk Sequelize
  else if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    message = 'Data already exists';
    data = err.errors.map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (
    err.name === 'SequelizeValidationError' ||
    err.name === 'SequelizeForeignKeyConstraintError'
  ) {
    statusCode = err.name === 'SequelizeForeignKeyConstraintError' ? 409 : 400;
    message =
      err.name === 'SequelizeForeignKeyConstraintError'
        ? 'Data terkait tidak valid'
        : 'Validasi database gagal';
    data = (err.errors || []).map((e) => ({ field: e.path, message: e.message }));
  }

  if (process.env.NODE_ENV === 'development' || statusCode === 500) {
    console.error(`[${err.name || 'Error'}] ${message}`, err.stack);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    data,
  });
};
