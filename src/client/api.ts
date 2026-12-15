import { locale } from './i18n.ts';
import { isErrorCode, type ErrorCode } from '../shared/errors.ts';
import type { Collection } from '../shared/collection.ts';
import { parseBoard, type SessionAction } from '../shared/api.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: ErrorCode;
  constructor(status: number, code?: ErrorCode, message = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
interface RequestOptions {
  method?: 'GET' | 'PUT' | 'POST';
  data?: object;
  headers?: Record<string, string>;
}
// Centralize the HTTP contract. The collection version is an opaque ETag.
async function request(path: string, { method = 'GET', data, headers = {} }: RequestOptions = {}) {
  const response = await fetch('/api/' + path, {
    method,
    cache: 'no-store',
    headers: {
      'Accept-Language': locale.value,
      ...(data ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status,
      isErrorCode(problem?.code) ? problem.code : undefined,
      typeof problem?.error === 'string' ? problem.error : '',
    );
  }
  return response;
}

async function fetchCollection() {
  const response = await request('data');
  return {
    data: parseBoard(await response.json()),
    version: response.headers.get('ETag'),
    serverTime: Date.parse(response.headers.get('Date') ?? '') || Date.now(),
  };
}

async function writeCollection(data: Collection, version: string | null) {
  if (!version) throw new ApiError(428, 'missingVersion');
  const response = await request('data', { method: 'PUT', data, headers: { 'If-Match': version } });
  return response.headers.get('ETag');
}

function postCredentials(action: SessionAction, data: Record<string, string>) {
  return request(action, { method: 'POST', data });
}

export { fetchCollection, postCredentials, writeCollection };
