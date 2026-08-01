export class AppError extends Error {
  constructor(message, statusCode = 500, data = null) {
    super(message);

    this.name = 'AppError';
    this.statusCode = statusCode;
    this.success = false;
    this.data = data;

    Error.captureStackTrace(this, this.constructor);
  }
}
