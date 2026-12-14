import { describe, it, expect } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { parseApiError } from '@/utils/apiError';

describe('parseApiError', () => {
  it('surfaces backend validationErrors details instead of generic Invalid input parameters', () => {
    const headers = new AxiosHeaders();
    const err = new AxiosError(
      'Request failed with status code 400',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 400,
        statusText: 'Bad Request',
        headers,
        config: { headers },
        data: {
          status: 400,
          error: 'Validation Failed',
          message: 'Invalid input parameters',
          validationErrors: {
            code: 'Department code must be between 2 and 20 characters',
          },
        },
      }
    );

    const parsed = parseApiError(err);
    expect(parsed.isValidation).toBe(true);
    expect(parsed.fieldErrors.code).toBe('Department code must be between 2 and 20 characters');
    expect(parsed.message).toBe('Department code must be between 2 and 20 characters');
  });
});
