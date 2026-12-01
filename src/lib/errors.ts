export type AppErrorCode =
  | "INVALID_URL"
  | "TWEET_NOT_FOUND"
  | "NO_MEDIA"
  | "DURATION_EXCEEDED"
  | "FILE_TOO_LARGE"
  | "CONVERSION_FAILED"
  | "RATE_LIMITED"
  | "CAPTCHA_FAILED"
  | "UPSTREAM_ERROR";

const ERROR_STATUS_MAP: Record<AppErrorCode, number> = {
  INVALID_URL: 400,
  CAPTCHA_FAILED: 403,
  TWEET_NOT_FOUND: 404,
  NO_MEDIA: 404,
  FILE_TOO_LARGE: 413,
  DURATION_EXCEEDED: 422,
  RATE_LIMITED: 429,
  CONVERSION_FAILED: 500,
  UPSTREAM_ERROR: 502,
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly statusCode: number;

  constructor(code: AppErrorCode, message: string, statusCode?: number) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode ?? ERROR_STATUS_MAP[code];
  }
}
