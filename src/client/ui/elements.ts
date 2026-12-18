import { validateUrl, type Link, type Section } from '../../shared/collection.ts';

// Select fixed elements after the app has mounted. Optional nodes use querySelector directly.
export function $<T extends HTMLElement = HTMLElement>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error('Missing UI element ' + selector);
  return element;
}
export const mobile = () => matchMedia('(max-width: 640px)').matches;
export const background = () => [$('.page'), $('#actionbar'), $('#toast')];

export function linkTitle(section: Section, link: Link) {
  return section.layout === 'articles' ? link.desc?.trim() || link.name : link.name;
}

export function nameHue(name: string) {
  let hue = 0;
  for (const char of name) hue = (hue * 31 + (char.codePointAt(0) ?? 0)) % 360;
  return hue;
}
export function uid() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // LAN HTTP pages have getRandomValues, but randomUUID requires a secure context.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
export function normalizeUrl(raw: string) {
  const value = String(raw || '').trim();
  const url = validateUrl(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  return url.href;
}

export function safeHref(raw: string) {
  try {
    validateUrl(raw);
    return raw;
  } catch {
    return '#';
  }
}
