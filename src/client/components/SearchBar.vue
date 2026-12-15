<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { state, currentEngine, searchInput, visibleSections } from '../state.ts';
import { setSearchQuery, setSearchTarget, searchKeydown, submitSearch } from '../search/events.ts';
import { bindSearchHelp } from '../search/help.ts';
import { bindEngineGestures } from '../search/swipe.ts';

const engine = computed(currentEngine);
const labels: Record<string, string> = { google: 'G', bing: 'b', baidu: '百', duckduckgo: 'D' };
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
  bindSearchHelp();
  bindEngineGestures();
});
</script>
<template>
  <div class="search" id="search-area">
    <form
      class="search__field"
      id="search-form"
      role="search"
      @submit.prevent="submitSearch"
      :aria-label="state.filtering ? '筛选收藏' : '网页搜索'"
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
            aria-label="搜索引擎"
            :value="engine.id"
            :disabled="state.filtering"
            @change="changeEngine"
          >
            <option v-for="entry in state.data.searchEngines" :key="entry.id" :value="entry.id">
              {{ entry.name }}
            </option>
            <option v-if="state.admin" value="__manage__">管理搜索引擎…</option>
          </select>
        </div>
        <span class="search__filter-mark" id="search-filter-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M4 5h16l-6 7v6l-4 2v-8z" stroke-linejoin="round" />
          </svg>
          <span class="search__filter-name">筛选收藏</span>
        </span>
      </div>
      <input
        id="search"
        :value="state.query"
        @input="changeQuery"
        @keydown="searchKeydown"
        @compositionstart="state.searchComposing = true"
        @compositionend="state.searchComposing = false"
        :aria-label="state.filtering ? '筛选收藏' : '搜索网页'"
        aria-describedby="search-shortcuts"
        aria-keyshortcuts="ArrowUp ArrowDown"
        class="search__input"
        type="search"
        :enterkeyhint="state.filtering ? 'go' : 'search'"
        placeholder="搜索网页，/ 筛选收藏"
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
        aria-label="清空输入"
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
        :aria-label="state.filtering ? '打开首个匹配链接' : '搜索网页'"
        :title="state.filtering ? '打开首个匹配链接' : '使用 ' + engine.name + ' 搜索'"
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
          <span id="search-help-submit">{{ state.filtering ? '打开结果' : '搜索网页' }}</span></span
        >
        <span><kbd>/</kbd> 筛选收藏</span>
        <span class="search-help__keyboard"><kbd>↑ ↓</kbd> 切换筛选与搜索引擎</span>
        <span class="search-help__keyboard"><kbd>Ctrl</kbd> 连按两次，按字母打开链接</span>
        <span class="search-help__touch"><kbd>↔</kbd> 轻扫切引擎</span>
      </div>
      <p class="search-help__keyboard">悬停输入框可再次查看</p>
      <p class="search-help__touch">长按左侧图标可再次查看</p>
    </div>
  </div>
</template>
