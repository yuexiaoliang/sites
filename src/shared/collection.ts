import { ValidationError, type ErrorCode } from './errors.ts';
import { validateEngine } from './search.ts';

// A long title must survive moves between article lists and regular cards.
export const LINK_NAME_LIMIT = 1024;

export interface Link {
  id: string;
  name: string;
  url: string;
  desc?: string;
  /** Explicitly share this link while its section stays private. */
  shared?: boolean;
  /** Keep this link private even if its section is public. */
  private?: boolean;
}
export interface Section {
  id: string;
  name: string;
  private: boolean;
  layout?: 'cards' | 'articles';
  links: Link[];
}
export interface SearchEngine {
  id: string;
  name: string;
  url: string;
}
export interface Collection {
  sections: Section[];
  searchEngines: SearchEngine[];
}
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function check(value: unknown, code: ErrorCode): asserts value {
  if (!value) throw new ValidationError(code);
}

function checkItem(
  item: unknown,
  known: Set<string>,
  kind: 'section' | 'link' | 'engine',
  limit = 120,
): asserts item is Record<string, unknown> & { id: string; name: string } {
  check(isRecord(item), `${kind}Format`);
  check(
    typeof item.id === 'string' && item.id.trim() && item.id.length <= 128 && !known.has(item.id),
    `${kind}Id`,
  );
  known.add(item.id);
  check(
    typeof item.name === 'string' && item.name.trim() && item.name.length <= limit,
    `${kind}Name`,
  );
}

export function validateUrl(value: unknown) {
  check(typeof value === 'string' && value.length <= 8192 && !/[\r\n\t]/.test(value), 'invalidUrl');
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new ValidationError('invalidUrl');
  }
  check(
    ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password,
    'unsafeUrl',
  );
  return parsed;
}

// Only the one-time importer is allowed to infer missing fields.
export function validateCollection(data: unknown): asserts data is Collection {
  check(isRecord(data), 'invalidCollection');
  check(Array.isArray(data.sections), 'missingSections');
  const ids = new Set(['all']);
  for (const section of data.sections) {
    checkItem(section, ids, 'section');
    check(typeof section.private === 'boolean', 'visibility');
    check(
      section.layout === undefined || section.layout === 'cards' || section.layout === 'articles',
      'sectionLayout',
    );
    check(Array.isArray(section.links), 'missingLinks');
    for (const link of section.links) {
      checkItem(link, ids, 'link', LINK_NAME_LIMIT);
      check(link.shared === undefined || typeof link.shared === 'boolean', 'linkSharing');
      check(link.private === undefined || typeof link.private === 'boolean', 'linkSharing');
      check(!(link.private && link.shared), 'linkSharing');
      validateUrl(link.url);
      check(link.desc === undefined || typeof link.desc === 'string', 'invalidNote');
    }
  }

  check(Array.isArray(data.searchEngines) && data.searchEngines.length, 'lastEngine');
  const engines = new Set(['__manage__']);
  for (const engine of data.searchEngines) {
    checkItem(engine, engines, 'engine', 80);
    validateUrl(engine.url);
    validateEngine({ name: engine.name, url: String(engine.url) });
  }
}
