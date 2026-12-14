import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import { api } from './client';
import type { components, operations, paths } from './schema';

export type { components, operations, paths };
export type Schemas = components['schemas'];

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

type PathsWithMethod<M extends HttpMethod> = {
  [P in keyof paths]: paths[P] extends Record<M, unknown> ? P : never;
}[keyof paths];

type OperationOf<P extends keyof paths, M extends HttpMethod> =
  paths[P][M] extends Record<string, unknown> ? paths[P][M] : never;

type PathParamsOf<Op> = Op extends { parameters: { path?: infer P } }
  ? Exclude<P, undefined>
  : never;

type QueryParamsOf<Op> = Op extends { parameters: { query?: infer Q } }
  ? Exclude<Q, undefined>
  : never;

type JsonBodyOf<Op> = Op extends {
  requestBody?: { content: { 'application/json': infer B } };
}
  ? B
  : Op extends {
        requestBody: { content: { 'application/json': infer B } };
      }
    ? B
    : never;

type Response200Or201<Op> = Op extends { responses: infer R }
  ? R extends { 200: { content: { '*/*': infer T } } }
    ? T
    : R extends { 200: { content: { 'application/json': infer T } } }
      ? T
      : R extends { 201: { content: { '*/*': infer T } } }
        ? T
        : R extends { 201: { content: { 'application/json': infer T } } }
          ? T
          : void
  : void;

export interface ApiResultWithClock<T> {
  data: T;
  serverDateHeader: string | null;
}

function interpolatePath(
  template: string,
  pathParams?: Record<string, string | number>
): string {
  const withoutApiPrefix = template.startsWith('/api/')
    ? template.slice(4)
    : template === '/api'
      ? '/'
      : template;

  if (!pathParams) {
    return withoutApiPrefix;
  }

  return withoutApiPrefix.replace(/\{([^}]+)\}/g, (_, key: string) => {
    const value = pathParams[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter "${key}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}

export interface TypedRequestOptions<P extends keyof paths, M extends HttpMethod> {
  pathParams?: PathParamsOf<OperationOf<P, M>>;
  query?: QueryParamsOf<OperationOf<P, M>>;
  body?: JsonBodyOf<OperationOf<P, M>>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  config?: Omit<AxiosRequestConfig, 'url' | 'method' | 'params' | 'data' | 'headers' | 'signal'>;
}

/**
 * Single typed OpenAPI request wrapper backed by `docs/openapi.json` (`src/api/schema.d.ts`)
 * and the authenticated Axios instance (`src/api/client.ts`).
 */
export async function requestTypedWithMeta<
  P extends keyof paths,
  M extends HttpMethod & keyof paths[P],
>(
  method: M,
  path: P,
  options?: TypedRequestOptions<P, M>
): Promise<ApiResultWithClock<Response200Or201<OperationOf<P, M>>>> {
  const url = interpolatePath(
    String(path),
    options?.pathParams as Record<string, string | number> | undefined
  );

  const reqConfig: AxiosRequestConfig = {
    method,
    url,
    params: options?.query,
    data: options?.body,
    headers: options?.headers,
    signal: options?.signal,
    ...options?.config,
  };

  const response: AxiosResponse<Response200Or201<OperationOf<P, M>>> =
    await api.request<Response200Or201<OperationOf<P, M>>>(reqConfig);

  const rawDate = response.headers?.date;
  return {
    data: response.data,
    serverDateHeader: typeof rawDate === 'string' ? rawDate : null,
  };
}

export async function requestTyped<
  P extends keyof paths,
  M extends HttpMethod & keyof paths[P],
>(
  method: M,
  path: P,
  options?: TypedRequestOptions<P, M>
): Promise<Response200Or201<OperationOf<P, M>>> {
  const { data } = await requestTypedWithMeta(method, path, options);
  return data;
}

export const typedApi = {
  get: <P extends PathsWithMethod<'get'>>(
    path: P,
    options?: TypedRequestOptions<P, 'get'>
  ) => requestTyped('get', path, options),

  post: <P extends PathsWithMethod<'post'>>(
    path: P,
    options?: TypedRequestOptions<P, 'post'>
  ) => requestTyped('post', path, options),

  put: <P extends PathsWithMethod<'put'>>(
    path: P,
    options?: TypedRequestOptions<P, 'put'>
  ) => requestTyped('put', path, options),

  delete: <P extends PathsWithMethod<'delete'>>(
    path: P,
    options?: TypedRequestOptions<P, 'delete'>
  ) => requestTyped('delete', path, options),

  getWithMeta: <P extends PathsWithMethod<'get'>>(
    path: P,
    options?: TypedRequestOptions<P, 'get'>
  ) => requestTypedWithMeta('get', path, options),

  postWithMeta: <P extends PathsWithMethod<'post'>>(
    path: P,
    options?: TypedRequestOptions<P, 'post'>
  ) => requestTypedWithMeta('post', path, options),

  /**
   * Multipart complaint submission with Idempotency-Key header.
   */
  submitComplaintMultipart: async (
    payload: Schemas['CreateComplaintRequest'],
    files: File[],
    idempotencyKey: string
  ): Promise<ApiResultWithClock<Schemas['ComplaintSubmissionResponse']>> => {
    const form = new FormData();
    form.append('payload', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
    for (const file of files) {
      form.append('files', file);
    }
    const response = await api.post<Schemas['ComplaintSubmissionResponse']>('/complaints', form, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'Idempotency-Key': idempotencyKey,
      },
    });
    const rawDate = response.headers?.date;
    return {
      data: response.data,
      serverDateHeader: typeof rawDate === 'string' ? rawDate : null,
    };
  },

  /**
   * Multipart officer AFTER-photo upload.
   */
  uploadOfficerAttachments: async (
    complaintId: string,
    files: File[],
    type: 'AFTER' | 'BEFORE' | 'CITIZEN_REPLY' = 'AFTER'
  ): Promise<Schemas['AttachmentMetadataDto'][]> => {
    const form = new FormData();
    for (const file of files) {
      form.append('files', file);
    }
    const response = await api.post<Schemas['AttachmentMetadataDto'][]>(
      `/officer/complaints/${encodeURIComponent(complaintId)}/attachments`,
      form,
      {
        params: { type },
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );
    return response.data;
  },

  /**
   * Fetch authorised complaint attachment binary as a Blob (caller must revoke ObjectURL).
   */
  fetchAttachmentBlob: async (
    complaintId: string,
    attachmentId: string,
    thumbnail = true
  ): Promise<Blob> => {
    const response = await api.get<Blob>(
      `/complaints/${encodeURIComponent(complaintId)}/attachments/${encodeURIComponent(attachmentId)}`,
      {
        params: { thumbnail },
        responseType: 'blob',
      }
    );
    return response.data;
  },
};
