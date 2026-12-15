<script setup lang="ts">
import { ui } from '../i18n.ts';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { state, currentEngine, searchInput, visibleSections } from '../state.ts';
import { setSearchQuery, setSearchTarget, searchKeydown, submitSearch } from '../search/events.ts';
import { bindSearchHelp } from '../search/help.ts';
import { bindEngineGestures } from '../search/swipe.ts';

const engine = computed(currentEngine);
const narrowScreen = matchMedia('(max-width: 640px)');
const compact = ref(narrowScreen.matches);
function updateWidth() {
  compact.value = narrowScreen.matches;
}
const labels: Record<string, string> = { google: 'G', bing: 'b' };
const mark = computed(
  () => labels[engine.value.id] ?? Array.from(engine.value.name)[0].toUpperCase(),
);
const canSubmit = computed(
  () =>
    Boolean(searchInput().query) &&
    (!state.filtering || visibleSections.value.some((s) => s.links.length)),
);
function changeQuery(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return;
  const value = event.target.value;
  // Switching from "//api" to a web search keeps the second slash literal.
  const literalSlash = !state.filtering && state.query.startsWith('/');
  setSearchQuery(value, value.startsWith('/') && !literalSlash);
}
function changeEngine(event: Event) {
  if (event.target instanceof HTMLSelectElement) setSearchTarget(event.target.value);
}
function clear() {
  setSearchQuery('');
  document.querySelector<HTMLInputElement>('#search')?.focus({ preventScroll: true });
}
onMounted(() => {
  narrowScreen.addEventListener('change', updateWidth);
  bindSearchHelp();
  bindEngineGestures();
});
onUnmounted(() => narrowScreen.removeEventListener('change', updateWidth));
</script>
<template>
  <div class="search" id="search-area">
    <form
      class="search__field"
      id="search-form"
      role="search"
      @submit.prevent="submitSearch"
      :aria-label="state.filtering ? ui.search.filter : ui.search.web"
    >
      <div class="search__scope" id="search-scope" :class="{ 'is-filtering': state.filtering }">
        <div class="search__provider" id="search-provider" :inert="state.filtering">
          <span
            class="search__provider-icon"
            id="search-provider-icon"
            :data-engine="engine.id"
            aria-hidden="true"
            >{{ mark }}</span
          >
          <span class="search__provider-name" id="search-provider-name" aria-hidden="true">{{
            engine.name
          }}</span>
          <svg
            class="search__chevron"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path d="m7 10 5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <select
            id="search-engine"
            class="search__engine"
            :aria-label="ui.search.engine"
            :value="engine.id"
            :disabled="state.filtering"
            @change="changeEngine"
          >
            <option v-for="entry in state.data.searchEngines" :key="entry.id" :value="entry.id">
              {{ entry.name }}
            </option>
            <option v-if="state.admin" value="__manage__">{{ ui.search.manage }}</option>
          </select>
        </div>
        <span class="search__filter-mark" id="search-filter-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M4 5h16l-6 7v6l-4 2v-8z" stroke-linejoin="round" />
          </svg>
          <span class="search__filter-name">{{ ui.search.filterBadge }}</span>
        </span>
      </div>
      <input
        id="search"
        :value="state.query"
        @input="changeQuery"
        @keydown="searchKeydown"
        @compositionstart="state.searchComposing = true"
        @compositionend="state.searchComposing = false"
        :aria-label="state.filtering ? ui.search.filter : ui.search.search"
        aria-describedby="search-shortcuts"
        aria-keyshortcuts="ArrowUp ArrowDown"
        class="search__input"
        type="search"
        :enterkeyhint="state.filtering ? 'go' : 'search'"
        :placeholder="compact ? ui.search.shortPlaceholder : ui.search.placeholder"
        autocomplete="off"
        spellcheck="false"
        autocapitalize="off"
        autocorrect="off"
      />
      <button
        type="button"
        class="search__clear"
        :class="{ 'is-empty': !state.query }"
        @click="clear"
        id="search-clear"
        data-action="clear-search"
        :aria-label="ui.search.clear"
        :disabled="!state.query"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          aria-hidden="true"
        >
          <path d="m7 7 10 10M17 7 7 17" stroke-linecap="round" />
        </svg>
      </button>
      <button
        type="submit"
        class="search__submit"
        id="search-submit"
        :aria-label="state.filtering ? ui.search.openFirst : ui.search.search"
        :title="state.filtering ? ui.search.openFirst : ui.search.searchWith(engine.name)"
        :disabled="!canSubmit"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          aria-hidden="true"
        >
          <path d="M5 12h14m-5-5 5 5-5 5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </form>
    <div class="search-help" id="search-shortcuts" role="tooltip" hidden>
      <div class="search-help__items">
        <span
          ><kbd>Enter</kbd>
          <span id="search-help-submit">{{
            state.filtering ? ui.search.openResult : ui.search.search
          }}</span></span
        >
        <span><kbd>/</kbd> {{ ui.search.filter }}</span>
        <span class="search-help__keyboard"><kbd>↑ ↓</kbd> {{ ui.search.switchMode }}</span>
        <span class="search-help__keyboard"><kbd>Ctrl</kbd> {{ ui.search.hints }}</span>
        <span class="search-help__touch"><kbd>↔</kbd> {{ ui.search.swipe }}</span>
      </div>
      <p class="search-help__keyboard">{{ ui.search.hover }}</p>
      <p class="search-help__touch">{{ ui.search.hold }}</p>
    </div>
  </div>
</template>
