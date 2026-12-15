import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { errors, ValidationError } from '../../shared/errors.ts';
import { terminalLocale } from '../messages.ts';
import { defaults } from '../../shared/search.ts';
import { validateCollection, isRecord, type Collection } from '../../shared/collection.ts';

function withId(value: unknown) {
  if (!isRecord(value)) throw new ValidationError('linkFormat');
  return { ...value, id: value.id || randomUUID() };
}

export function importData(filename?: string | null): Collection {
  try {
    return parseImport(filename ? JSON.parse(readFileSync(filename, 'utf8')) : { sections: [] });
  } catch (error) {
    if (error instanceof SyntaxError)
      throw new Error(errors[terminalLocale].invalidJson, { cause: error });
    if (error instanceof ValidationError)
      throw new Error(errors[terminalLocale][error.code], { cause: error });
    throw error;
  }
}

// Older exports don't specify visibility. Import them as private.
function parseImport(data: unknown): Collection {
  if (!isRecord(data) || !Array.isArray(data.sections))
    throw new ValidationError('missingSections');
  const collection = {
    sections: data.sections.map((section: unknown) => {
      if (!isRecord(section) || !Array.isArray(section.links))
        throw new ValidationError('missingLinks');
      return {
        ...withId(section),
        private: section.private ?? true,
        links: section.links.map(withId),
      };
    }),
    searchEngines: data.searchEngines === undefined ? defaults : data.searchEngines,
  };
  validateCollection(collection);
  return collection;
}
