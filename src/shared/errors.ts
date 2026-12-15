import type { Locale } from './locale.ts';
import en from './locales/en.ts';
import zhCN from './locales/zh-CN.ts';

export type ErrorCode = keyof typeof en;
export const errors: Record<Locale, Record<ErrorCode, string>> = { en, 'zh-CN': zhCN };

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && Object.hasOwn(en, value);
}

export class ValidationError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) {
    super(en[code]);
    this.code = code;
  }
}
