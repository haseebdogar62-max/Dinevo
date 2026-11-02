import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@cafeos/database';
import { ERROR_CODES, type ErrorCode } from '@cafeos/shared-types';
import type { Request, Response } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import { AppError } from './errors';
import { requestIdOf } from './request';

interface Problem {
  status: number;
  code: ErrorCode;
  title: string;
  detail?: string;
  extra?: Record<string, unknown>;
  headers?: Record<string, string>;
}

const STATUS_CODES: Record<number, { code: ErrorCode; title: string }> = {
  400: { code: ERROR_CODES.VALIDATION_FAILED, title: 'Bad request' },
  401: { code: ERROR_CODES.UNAUTHENTICATED, title: 'Authentication required' },
  403: { code: ERROR_CODES.FORBIDDEN, title: 'Forbidden' },
  404: { code: ERROR_CODES.NOT_FOUND, title: 'Not found' },
  409: { code: ERROR_CODES.CONFLICT, title: 'Conflict' },
  413: { code: ERROR_CODES.PAYLOAD_TOO_LARGE, title: 'Payload too large' },
  429: { code: ERROR_CODES.RATE_LIMITED, title: 'Too many requests' },
};

/** Turns every error into RFC 9457 application/problem+json. Never leaks stack traces, SQL or internals. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const problem = this.toProblem(exception);
    if (problem.status >= 500) {
      const err = exception instanceof Error ? exception : new Error(String(exception));
      this.logger.error(
        `${req.method} ${req.path} failed (request ${requestIdOf(req)}): ${err.message}`,
        err.stack,
      );
    }
    if (res.headersSent) return;
    if (problem.headers) res.set(problem.headers);
    res
      .status(problem.status)
      .type('application/problem+json')
      .json({
        type: `urn:cafeos:problem:${problem.code}`,
        title: problem.title,
        status: problem.status,
        ...(problem.detail ? { detail: problem.detail } : {}),
        code: problem.code,
        requestId: requestIdOf(req),
        instance: req.originalUrl.split('?')[0],
        ...problem.extra,
      });
  }

  private toProblem(exception: unknown): Problem {
    if (exception instanceof AppError) {
      return {
        status: exception.status,
        code: exception.code,
        title: exception.title,
        detail: exception.detail,
        extra: exception.extra,
        headers: exception.headers,
      };
    }
    if (exception instanceof ZodValidationException) {
      const zodError = exception.getZodError() as {
        issues?: Array<{ path: PropertyKey[]; message: string }>;
      };
      const errors = (zodError.issues ?? []).map((i) => ({
        path: i.path.map(String).join('.'),
        message: i.message,
      }));
      return {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        title: 'Request validation failed',
        extra: { errors },
      };
    }
    if (exception instanceof HttpException) {
      return this.fromStatus(exception.getStatus());
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002')
        return {
          status: 409,
          code: ERROR_CODES.CONFLICT,
          title: 'Conflict',
          detail: 'The resource already exists',
        };
      if (exception.code === 'P2025')
        return { status: 404, code: ERROR_CODES.NOT_FOUND, title: 'Resource not found' };
    }
    const status =
      (exception as { status?: unknown; statusCode?: unknown } | null)?.status ??
      (exception as { statusCode?: unknown } | null)?.statusCode;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      // body-parser errors (too large, malformed JSON)
      const type = (exception as { type?: string }).type;
      if (type === 'entity.parse.failed')
        return { status: 400, code: ERROR_CODES.VALIDATION_FAILED, title: 'Malformed JSON body' };
      return this.fromStatus(status);
    }
    return { status: 500, code: ERROR_CODES.INTERNAL, title: 'Internal server error' };
  }

  private fromStatus(status: number): Problem {
    const known = STATUS_CODES[status];
    if (known) return { status, ...known };
    return status >= 500
      ? { status: 500, code: ERROR_CODES.INTERNAL, title: 'Internal server error' }
      : { status, code: ERROR_CODES.VALIDATION_FAILED, title: 'Request failed' };
  }
}
