import { computed, ref, watch, watchEffect } from 'vue';
import { isLocale, preferredLocale, type Locale } from '../shared/locale.ts';
import en from './locales/en.ts';
import zhCN from './locales/zh-CN.ts';

const key = 'sites-locale';
const messages: Record<Locale, typeof en> = { en, 'zh-CN': zhCN };

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(key);
    if (isLocale(saved)) return saved;
  } catch {
    // Language switching also works without browser storage.
  }
  return preferredLocale(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

export const locale = ref<Locale>(initialLocale());
export const ui = computed(() => messages[locale.value]);

watch(locale, (value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Keep the choice for this tab.
  }
});

watchEffect(() => {
  const { title, description } = ui.value.site;
  document.documentElement.lang = locale.value;
  document.title = title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  document
    .querySelector('link[rel="manifest"]')
    ?.setAttribute(
      'href',
      locale.value === 'en' ? '/site.webmanifest' : `/site.${locale.value}.webmanifest`,
    );
});
