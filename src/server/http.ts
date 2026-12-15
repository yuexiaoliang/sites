import { ValidationError, errors, type ErrorCode } from '../shared/errors.ts';
import { preferredLocale } from '../shared/locale.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isRecord } from '../shared/collection.ts';

class HttpError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  constructor(status: number, code: ErrorCode) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export function reject(status: number, code: ErrorCode): never {
  throw new HttpError(status, code);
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
    reject(415, 'jsonRequired');
  if (Number(req.headers['content-length']) > limit) reject(413, 'requestTooLarge');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) reject(413, 'requestTooLarge');
    chunks.push(chunk);
  }
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    reject(400, 'invalidJson');
  }
  if (!isRecord(body)) reject(400, 'invalidRequest');
  return body;
}

export function handleError(res: ServerResponse, error: unknown) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  const status =
    error instanceof HttpError ? error.status : error instanceof ValidationError ? 400 : 500;
  const code =
    error instanceof HttpError || error instanceof ValidationError
      ? error.code
      : 'serviceUnavailable';
  if (status === 500) console.error(error);
  const locale = requestLocale(res.req.headers['accept-language']);
  res.setHeader('Content-Language', locale);
  res.setHeader('Vary', 'Accept-Language');
  send(res, status, { code, error: errors[locale][code] });
}

function requestLocale(header = '') {
  const preferences = header
    .split(',')
    .map((entry) => {
      const [tag, weight] = entry.trim().split(/\s*;\s*q\s*=\s*/i);
      return { tag, weight: weight === undefined ? 1 : Number(weight) };
    })
    .filter((entry) => entry.weight > 0 && entry.weight <= 1)
    .sort((a, b) => b.weight - a.weight);
  return preferredLocale(preferences.map((entry) => entry.tag));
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
  if (!allowed) reject(403, 'invalidHost');
  const reading = ['GET', 'HEAD'].includes(req.method ?? '');
  if (!reading && req.headers.origin !== (origin?.origin ?? `http://${host}`))
    reject(403, 'invalidOrigin');
}
