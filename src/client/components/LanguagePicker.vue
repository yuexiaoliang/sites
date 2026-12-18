<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue';
import { languages, type Locale } from '../../shared/locale.ts';
import { locale, ui } from '../i18n.ts';
import AppIcon from './AppIcon.vue';

const expanded = ref(false);
// A click on an already focused trigger can inherit its keyboard focus ring.
const pointerInput = ref(false);
const trigger = useTemplateRef('trigger');
const menu = useTemplateRef('menu');

async function openMenu(position: 'current' | 'first' | 'last' = 'current') {
  expanded.value = true;
  await nextTick();
  const selector = position === 'current' ? '[aria-checked="true"]' : `button:${position}-child`;
  menu.value?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
}

function closeMenu() {
  expanded.value = false;
  trigger.value?.focus({ preventScroll: true });
}

function choose(language: Locale) {
  locale.value = language;
  closeMenu();
}

function moveFocus(event: KeyboardEvent) {
  if (!(event.target instanceof HTMLButtonElement)) return;
  const items = Array.from(menu.value?.querySelectorAll('button') ?? []);
  const index = items.indexOf(event.target);
  const next: Record<string, number> = {
    ArrowDown: (index + 1) % items.length,
    ArrowUp: (index - 1 + items.length) % items.length,
    Home: 0,
    End: items.length - 1,
  };
  if (!Object.hasOwn(next, event.key)) return;
  event.preventDefault();
  items[next[event.key]].focus({ preventScroll: true });
}

function leavePicker(event: FocusEvent) {
  if (
    event.currentTarget instanceof Element &&
    (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget))
  ) {
    expanded.value = false;
    pointerInput.value = false;
  }
}
</script>

<template>
  <!-- Keep focus inside the open menu until a click selects an item, even on Safari. -->
  <div
    class="language-picker"
    :class="{ 'via-pointer': pointerInput }"
    @pointerdown="pointerInput = true"
    @keydown.capture="pointerInput = false"
    @focusout="leavePicker"
    @mousedown="expanded && $event.preventDefault()"
  >
    <button
      id="language"
      ref="trigger"
      class="language-trigger"
      type="button"
      :aria-label="ui.site.language"
      aria-describedby="current-language"
      aria-haspopup="menu"
      aria-controls="language-menu"
      :aria-expanded="expanded"
      @click="expanded ? closeMenu() : openMenu()"
      @keydown.down.prevent="openMenu('first')"
      @keydown.up.prevent="openMenu('last')"
    >
      <AppIcon name="globe" />
      <span id="current-language" :lang="locale">{{ languages[locale] }}</span>
      <svg
        class="language-chevron"
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="m5.5 8 4.5 4.5L14.5 8" />
      </svg>
    </button>
    <div
      v-show="expanded"
      id="language-menu"
      ref="menu"
      class="language-menu"
      role="menu"
      :aria-label="ui.site.language"
      @keydown.stop="moveFocus"
      @keydown.esc.prevent="closeMenu"
      @keydown.tab="closeMenu"
    >
      <button
        v-for="(name, id) in languages"
        :key="id"
        type="button"
        role="menuitemradio"
        tabindex="-1"
        :lang="id"
        :aria-checked="id === locale"
        @click="choose(id)"
      >
        {{ name }}
        <AppIcon v-if="id === locale" name="check" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.language-picker {
  position: relative;
  flex: none;
}
button {
  display: flex;
  align-items: center;
  color: var(--text);
  background: transparent;
  border: 0;
  white-space: nowrap;
  transition:
    color var(--motion-fast),
    background-color var(--motion-fast);
}
.language-trigger {
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 6px 9px;
  color: var(--text-2);
  border-radius: 9px;
  font-size: 12px;
  font-weight: 500;
}
.language-chevron {
  width: 13px;
  height: 13px;
  transition: rotate var(--motion-ui) var(--ease);
}
.language-trigger[aria-expanded='true'] {
  color: var(--accent-hover);
  background: var(--surface);
}
.language-trigger[aria-expanded='true'] .language-chevron {
  rotate: 180deg;
}
.language-menu {
  position: absolute;
  z-index: 19;
  top: calc(100% + 6px);
  right: 0;
  display: grid;
  gap: 2px;
  width: max-content;
  min-width: 148px;
  padding: 5px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 13px;
  box-shadow:
    0 10px 28px #17213716,
    0 2px 5px #17213708;
  animation: open-menu var(--motion-fast) var(--ease);
}
.language-menu button {
  justify-content: space-between;
  min-height: 36px;
  padding: 6px 11px;
  gap: 24px;
  border-radius: 8px;
  font-size: 13px;
}
.language-menu button[aria-checked='true'] {
  background: var(--accent-soft);
  color: var(--accent-hover);
  font-weight: 500;
}
.language-menu svg {
  stroke-width: 2.2;
}
.via-pointer button:focus-visible {
  outline: none;
}
.language-menu button:focus-visible {
  outline-offset: -2px;
}
@media (hover: hover) {
  .language-trigger[aria-expanded='false']:hover {
    color: var(--text);
    background: #ffffffb3;
  }
  .language-menu button[aria-checked='false']:hover {
    background: var(--surface-2);
  }
}
@media (max-width: 900px) {
  .language-trigger {
    min-width: 44px;
    min-height: 44px;
    gap: 1px;
    padding: 4px;
  }
  #current-language {
    display: none;
  }
}
@media (pointer: coarse) {
  .language-menu button {
    min-height: 44px;
    font-size: 14px;
  }
}
@keyframes open-menu {
  from {
    opacity: 0;
    translate: 0 -4px;
  }
}
</style>
