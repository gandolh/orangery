import type { ErrorBody, ErrorCode } from "@orangery/shared";

export type { ErrorCode } from "@orangery/shared";

export const ERROR_STATUS = {
  validation: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  day_closed: 409,
  older_count: 409,
  already_owned: 409,
  not_enough_coins: 409,
  not_owned: 409,
  other_account: 409,
  rate_limited: 429,
  internal: 500,
} as const satisfies Record<ErrorCode, number>;

export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

export function errorBody(code: ErrorCode, message: string): ErrorBody {
  return { error: { code, message } };
}
