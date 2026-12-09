import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface DatabaseError {
  code?: string;
  detail?: string;
  constraint?: string;
  message?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message: unknown = 'Unexpected server error';
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
        code = this.codeForStatus(status);
      } else {
        const payload = body as Record<string, any>;
        message = payload.message ?? exception.message;
        code = payload.code ?? this.codeForStatus(status);
        details = payload.details ?? payload.errors;
      }
    } else {
      const dbError = exception as DatabaseError;
      const mapped = this.mapDatabaseError(dbError);
      if (mapped) {
        status = mapped.status;
        code = mapped.code;
        message = mapped.message;
      } else if (exception instanceof Error) {
        message = exception.message;
      }
      this.logger.error(
        `${request.method} ${request.originalUrl} — ${
          exception instanceof Error ? exception.stack : String(exception)
        }`,
      );
    }

    const errorMessage = Array.isArray(message) ? message.join('; ') : message;
    response.status(status).json({
      statusCode: status,
      code,
      message: errorMessage,
      ...(details ? { details } : {}),
      timestamp: new Date().toISOString(),
      path: request.originalUrl,
    });
  }

  private codeForStatus(status: number): string {
    switch (status) {
      case 400:
        return 'BAD_REQUEST';
      case 401:
        return 'UNAUTHORIZED';
      case 403:
        return 'CAPABILITY_DENIED';
      case 404:
        return 'NOT_FOUND';
      case 409:
        return 'CONFLICT';
      case 422:
        return 'VALIDATION_ERROR';
      case 429:
        return 'RATE_LIMITED';
      default:
        return status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED';
    }
  }

  private mapDatabaseError(
    error: DatabaseError,
  ): { status: number; code: string; message: string } | null {
    switch (error?.code) {
      case '23505':
        return {
          status: HttpStatus.CONFLICT,
          code: 'DUPLICATE_RESOURCE',
          message: `A record with the same unique value already exists${
            error.constraint ? ` (${error.constraint})` : ''
          }`,
        };
      case '23503':
        return {
          status: HttpStatus.BAD_REQUEST,
          code: 'INVALID_REFERENCE',
          message: 'A referenced record does not exist or is still in use',
        };
      case '23502':
        return {
          status: HttpStatus.BAD_REQUEST,
          code: 'MISSING_REQUIRED_FIELD',
          message: 'A required field is missing',
        };
      case '22P02':
        return {
          status: HttpStatus.BAD_REQUEST,
          code: 'INVALID_INPUT',
          message: 'One of the supplied values has an invalid format',
        };
      case '23514':
        return {
          status: HttpStatus.BAD_REQUEST,
          code: 'CHECK_CONSTRAINT',
          message: `A value violates a database rule${
            error.constraint ? ` (${error.constraint})` : ''
          }`,
        };
      case '42501':
        return {
          status: HttpStatus.FORBIDDEN,
          code: 'DATABASE_PERMISSION_DENIED',
          message: 'The database rejected this operation',
        };
      default:
        return null;
    }
  }
}
