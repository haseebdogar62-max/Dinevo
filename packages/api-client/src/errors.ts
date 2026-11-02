import type { Problem } from '@cafeos/validation';

/** Every failed call becomes an ApiError. UI code branches on `code` and `status`, never on message text. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  /** Field-level messages from validation failures. */
  readonly fieldErrors: ReadonlyArray<{ path: string; message: string }>;
  readonly retryAfterSeconds: number | null;

  constructor(init: {
    status: number;
    code: string;
    title: string;
    detail?: string;
    requestId?: string | null;
    fieldErrors?: ReadonlyArray<{ path: string; message: string }>;
    retryAfterSeconds?: number | null;
  }) {
    super(init.detail ?? init.title);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.requestId = init.requestId ?? null;
    this.fieldErrors = init.fieldErrors ?? [];
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
  }

  static fromProblem(p: Problem, retryAfterHeader: string | null): ApiError {
    const retry = retryAfterHeader ? Number(retryAfterHeader) : NaN;
    return new ApiError({
      status: p.status,
      code: p.code,
      title: p.title,
      detail: p.detail,
      requestId: p.requestId,
      fieldErrors: p.errors,
      retryAfterSeconds: Number.isFinite(retry) ? retry : null,
    });
  }

  get isUnauthenticated(): boolean {
    return this.status === 401;
  }
}

export const CLIENT_ERROR_CODES = {
  NETWORK: 'NETWORK_ERROR',
  BAD_RESPONSE: 'BAD_RESPONSE',
} as const;
