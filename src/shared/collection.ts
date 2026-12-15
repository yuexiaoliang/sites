import { validateEngine } from './search.ts';

export interface Link {
  id: string;
  name: string;
  url: string;
  desc?: string;
}
export interface Section {
  id: string;
  name: string;
  private: boolean;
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
export class ValidationError extends Error {}

function check(value: unknown, message: string): asserts value {
  if (!value) throw new ValidationError(message);
}

function checkItem(
  item: unknown,
  known: Set<string>,
  kind: string,
  limit = 120,
): asserts item is Record<string, unknown> & { id: string; name: string } {
  check(isRecord(item), kind + '格式无效');
  check(
    typeof item.id === 'string' && item.id.trim() && item.id.length <= 128 && !known.has(item.id),
    kind + '必须使用唯一标识',
  );
  known.add(item.id);
  check(
    typeof item.name === 'string' && item.name.trim() && item.name.length <= limit,
    kind + '名称无效',
  );
}

export function validateUrl(value: unknown) {
  check(
    typeof value === 'string' && value.length <= 8192 && !/[\r\n\t]/.test(value),
    '网址格式无效',
  );
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new ValidationError('网址格式无效');
  }
  check(
    ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password,
    '网址应为不含登录凭据的 HTTP 或 HTTPS 地址',
  );
  return parsed;
}

// Only the one-time importer is allowed to infer missing fields.
export function validateCollection(data: unknown): asserts data is Collection {
  check(isRecord(data), '收藏格式无效');
  check(Array.isArray(data.sections), '数据必须包含 sections 数组');
  const ids = new Set(['all']);
  for (const section of data.sections) {
    checkItem(section, ids, '板块');
    check(typeof section.private === 'boolean', '请明确选择板块可见范围');
    check(Array.isArray(section.links), '板块必须包含链接列表');
    for (const link of section.links) {
      checkItem(link, ids, '链接');
      validateUrl(link.url);
      check(link.desc === undefined || typeof link.desc === 'string', '链接备注格式无效');
    }
  }

  check(Array.isArray(data.searchEngines) && data.searchEngines.length, '必须保留至少一个搜索引擎');
  const engines = new Set(['__manage__']);
  for (const engine of data.searchEngines) {
    checkItem(engine, engines, '搜索引擎', 80);
    validateUrl(engine.url);
    try {
      validateEngine({ name: engine.name, url: String(engine.url) });
    } catch (error) {
      throw new ValidationError(error instanceof Error ? error.message : '搜索引擎格式无效');
    }
  }
}
