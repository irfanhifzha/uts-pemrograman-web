import { ERROR_CODE, type ErrorCode } from '@rekampilah/shared';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | string;
  readonly details?: unknown;

  constructor(status: number, code: ErrorCode | string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message: string, details?: unknown) {
    return new ApiError(400, ERROR_CODE.VALIDATION_ERROR, message, details);
  }

  static unauthorized(message = 'Silakan masuk terlebih dahulu') {
    return new ApiError(401, ERROR_CODE.UNAUTHORIZED, message);
  }

  static forbidden(message = 'Anda tidak berhak mengakses data ini') {
    return new ApiError(403, ERROR_CODE.FORBIDDEN, message);
  }

  static notFound(message = 'Data tidak ditemukan') {
    return new ApiError(404, ERROR_CODE.NOT_FOUND, message);
  }

  static conflict(message: string, details?: unknown) {
    return new ApiError(409, ERROR_CODE.CONFLICT, message, details);
  }

  static business(message: string, details?: unknown) {
    return new ApiError(422, ERROR_CODE.BUSINESS_RULE, message, details);
  }
}
