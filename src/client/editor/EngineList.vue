<script setup lang="ts">
import { ui } from '../i18n.ts';
import { currentEngine, engines } from '../state.ts';
import { setSearchTarget } from '../search/events.ts';
import { openDialog, closeDialog } from './dialog.ts';
import AppIcon from '../components/AppIcon.vue';
function host(url: string) {
  return new URL(url.replaceAll('{query}', 'example')).hostname;
}
function useEngine(id: string) {
  setSearchTarget(id);
  closeDialog();
}
</script>
<template>
  <div class="engine-list">
    <div class="engine-row" v-for="entry in engines()" :key="entry.id">
      <button
        class="btn engine-row__choose"
        type="button"
        data-action="use-engine"
        :data-engine="entry.id"
        :aria-label="ui.engines.use(entry.name)"
        @click="useEngine(entry.id)"
      >
        <span class="engine-mark" aria-hidden="true">{{
          Array.from(entry.name)[0].toUpperCase()
        }}</span>
        <span class="engine-row__name"
          >{{ entry.name }}<small>{{ host(entry.url) }}</small></span
        >
        <em v-if="entry.id === currentEngine().id">{{ ui.engines.current }}</em>
      </button>
      <button
        class="btn icon-btn"
        type="button"
        data-action="edit-engine"
        :data-engine="entry.id"
        :aria-label="ui.engines.editNamed(entry.name)"
        @click="openDialog({ type: 'engine', id: entry.id })"
      >
        <AppIcon name="edit" />
      </button>
    </div>
  </div>
  <button
    class="btn sheet-action action-primary"
    type="button"
    data-action="add-engine"
    @click="openDialog({ type: 'engine' })"
  >
    <AppIcon name="plus" /> {{ ui.engines.add }}
  </button>
</template>
