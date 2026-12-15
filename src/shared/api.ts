import { isRecord, validateCollection, ValidationError, type Collection } from './collection.ts';
import { normalizeEngines } from './search.ts';

export type SessionAction = 'setup' | 'login' | 'logout' | 'password';
export interface BoardResponse extends Collection {
  admin: boolean;
  needsSetup: boolean;
  expiresAt?: number;
}

export function parseBoard(value: unknown): BoardResponse {
  if (!isRecord(value) || typeof value.admin !== 'boolean')
    throw new ValidationError('收藏响应格式无效');
  const data = {
    sections: value.sections,
    searchEngines: value.searchEngines ?? normalizeEngines(),
  };
  validateCollection(data);
  if (!value.admin && data.sections.some((section) => section.private))
    throw new ValidationError('访客数据包含私密板块');
  return {
    ...data,
    admin: value.admin,
    needsSetup: value.needsSetup === true,
    expiresAt: typeof value.expiresAt === 'number' ? value.expiresAt : undefined,
  };
}
