import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defaults } from '../../shared/search.ts';
import { validateCollection, isRecord, type Collection } from '../../shared/collection.ts';

function withId(value: unknown) {
  if (!isRecord(value)) throw new Error('导入条目格式无效');
  return { ...value, id: value.id || randomUUID() };
}

// Older exports don't specify visibility. Import them as private.
export function importData(filename?: string | null): Collection {
  const data: unknown = filename ? JSON.parse(readFileSync(filename, 'utf8')) : { sections: [] };
  if (!isRecord(data) || !Array.isArray(data.sections)) throw new Error('导入文件缺少板块');
  const collection = {
    sections: data.sections.map((section: unknown) => {
      if (!isRecord(section) || !Array.isArray(section.links))
        throw new Error('板块必须包含链接列表');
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
