import { AxiosError } from 'axios';

export interface ParsedApiError {
  status: number | null;
  code: string | null;
  message: string;
  fieldErrors: Record<string, string>;
  retryAfterSeconds: number | null;
  isConflict: boolean;
  isForbidden: boolean;
  isValidation: boolean;
  isRateLimited: boolean;
}

interface BackendErrorBody {
  message?: string;
  error?: string;
  code?: string;
  validationErrors?: Record<string, string>;
  fieldErrors?: Record<string, string>;
  errors?: Record<string, string> | Array<{ field?: string; message?: string }>;
  retryAfterSeconds?: number;
}

/**
 * Uniformly parses Axios/HTTP errors for 409 (stale version/state), 422 (validation/service area),
 * 403 (forbidden), and 429 (Retry-After countdown).
 */
export function parseApiError(err: unknown, fallbackMessage = 'Something went wrong.'): ParsedApiError {
  const empty: ParsedApiError = {
    status: null,
    code: null,
    message: fallbackMessage,
    fieldErrors: {},
    retryAfterSeconds: null,
    isConflict: false,
    isForbidden: false,
    isValidation: false,
    isRateLimited: false,
  };

  if (!(err instanceof AxiosError) || !err.response) {
    if (err instanceof Error && err.message) {
      return { ...empty, message: err.message };
    }
    return empty;
  }

  const { status, data, headers } = err.response;
  const body = (data && typeof data === 'object' ? data : {}) as BackendErrorBody;
  const fieldErrors: Record<string, string> = {};

  if (body.validationErrors && typeof body.validationErrors === 'object') {
    for (const [k, v] of Object.entries(body.validationErrors)) {
      if (typeof v === 'string') fieldErrors[k] = v;
    }
  } else if (body.fieldErrors && typeof body.fieldErrors === 'object') {
    for (const [k, v] of Object.entries(body.fieldErrors)) {
      if (typeof v === 'string') fieldErrors[k] = v;
    }
  } else if (Array.isArray(body.errors)) {
    for (const item of body.errors) {
      if (item.field && item.message) fieldErrors[item.field] = item.message;
    }
  } else if (body.errors && typeof body.errors === 'object') {
    for (const [k, v] of Object.entries(body.errors)) {
      if (typeof v === 'string') fieldErrors[k] = v;
    }
  }

  let retryAfterSeconds: number | null = null;
  const rawRetry = headers?.['retry-after'] ?? headers?.['Retry-After'];
  if (rawRetry !== undefined) {
    const parsed = Number(rawRetry);
    if (Number.isFinite(parsed) && parsed > 0) {
      retryAfterSeconds = Math.ceil(parsed);
    }
  }
  if (retryAfterSeconds === null && typeof body.retryAfterSeconds === 'number') {
    retryAfterSeconds = Math.ceil(body.retryAfterSeconds);
  }

  const detailMessages = Object.values(fieldErrors).filter(Boolean);
  const rawMessage = body.message || body.error || '';
  const isGenericValidationMsg =
    rawMessage.trim().toLowerCase() === 'invalid input parameters' ||
    rawMessage.trim().toLowerCase() === 'validation failed';

  const message =
    (detailMessages.length > 0 && (!rawMessage || isGenericValidationMsg)
      ? detailMessages.join('; ')
      : rawMessage) ||
    (status === 429 && retryAfterSeconds
      ? `Too many requests. Please try again in ${retryAfterSeconds}s.`
      : fallbackMessage);

  return {
    status,
    code: typeof body.code === 'string' ? body.code : null,
    message,
    fieldErrors,
    retryAfterSeconds,
    isConflict: status === 409,
    isForbidden: status === 403,
    isValidation: status === 422 || status === 400,
    isRateLimited: status === 429,
  };
}
