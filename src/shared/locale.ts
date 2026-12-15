export const languages = { en: 'English', 'zh-CN': '简体中文' } as const;
export type Locale = keyof typeof languages;
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && Object.hasOwn(languages, value);
}

// Browser language preferences and HTTP Accept-Language use the same matching rules.
export function preferredLocale(preferences: readonly string[]): Locale {
  const locales = Object.keys(languages).filter(isLocale);
  for (const preference of preferences) {
    const tag = preference.trim().toLowerCase();
    const exact = locales.find((locale) => locale.toLowerCase() === tag);
    if (exact) return exact;
    const family = locales.find((locale) => locale.split('-')[0] === tag.split('-')[0]);
    if (family) return family;
  }
  return 'en';
}
