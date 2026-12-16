import { ValidationError } from './errors.ts';
import { isRecord, validateCollection, type Collection } from './collection.ts';
import { normalizeEngines } from './search.ts';

export type SessionAction = 'setup' | 'login' | 'logout' | 'password';
export interface BoardResponse extends Collection {
  admin: boolean;
  needsSetup: boolean;
  expiresAt?: number;
}

export function parseBoard(value: unknown): BoardResponse {
  if (!isRecord(value) || typeof value.admin !== 'boolean')
    throw new ValidationError('invalidResponse');
  const data = {
    sections: value.sections,
    searchEngines: value.searchEngines ?? normalizeEngines(),
  };
  validateCollection(data);
  if (
    !value.admin &&
    data.sections.some((section) => section.private || section.links.some((link) => link.private))
  )
    throw new ValidationError('privateResponse');
  return {
    ...data,
    admin: value.admin,
    needsSetup: value.needsSetup === true,
    expiresAt: typeof value.expiresAt === 'number' ? value.expiresAt : undefined,
  };
}
