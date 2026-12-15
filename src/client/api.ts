import type { Collection } from '../shared/collection.ts';
import { parseBoard, type SessionAction } from '../shared/api.ts';

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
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
    headers: data ? { 'Content-Type': 'application/json', ...headers } : headers,
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    const message = problem.error || `请求失败 (${response.status})`;
    throw new ApiError(message, response.status);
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
  if (!version) throw new ApiError('缺少版本号，请重新加载', 428);
  const response = await request('data', { method: 'PUT', data, headers: { 'If-Match': version } });
  return response.headers.get('ETag');
}

function postCredentials(action: SessionAction, data: Record<string, string>) {
  return request(action, { method: 'POST', data });
}

export { fetchCollection, postCredentials, writeCollection };
