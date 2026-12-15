import type { IncomingMessage, ServerResponse } from 'node:http';
import { ValidationError, isRecord } from '../shared/collection.ts';

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function reject(status: number, message: string): never {
  throw new HttpError(status, message);
}

export function send(res: ServerResponse, status: number, payload: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

export async function readJson(
  req: IncomingMessage,
  limit: number,
): Promise<Record<string, unknown>> {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
    reject(415, '请使用 JSON');
  if (Number(req.headers['content-length']) > limit) reject(413, '请求体过大');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) reject(413, '请求体过大');
    chunks.push(chunk);
  }
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    reject(400, 'JSON 解析失败');
  }
  if (!isRecord(body)) reject(400, '请求格式无效');
  return body;
}

export function handleError(res: ServerResponse, error: unknown) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  if (error instanceof ValidationError) return send(res, 400, { error: error.message });
  if (error instanceof HttpError) return send(res, error.status, { error: error.message });
  console.error(error);
  send(res, 500, { error: '服务暂时不可用' });
}

export function protectRequest(req: IncomingMessage, res: ServerResponse, origin?: URL) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'",
  );
  const port = req.socket.localPort;
  const host = req.headers.host;
  const allowed = origin
    ? host === origin.host
    : [`127.0.0.1:${port}`, `localhost:${port}`].includes(host ?? '');
  if (!allowed) reject(403, '访问地址不匹配');
  const reading = ['GET', 'HEAD'].includes(req.method ?? '');
  if (!reading && req.headers.origin !== (origin?.origin ?? `http://${host}`))
    reject(403, '请求来源不匹配');
}
