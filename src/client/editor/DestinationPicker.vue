<script setup lang="ts">
import { ui } from '../i18n.ts';
import { computed, ref } from 'vue';
import { state, locate } from '../state.ts';
import { moveToSection } from '../board/move.ts';
import AppIcon from '../components/AppIcon.vue';
const { ids } = defineProps<{ ids: string[] }>();
const query = ref('');
const choices = computed(() =>
  state.data.sections.filter((s) =>
    s.name.toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
);
const current = computed(() => {
  const sources = new Set(ids.map((id) => locate(id)?.section.id));
  return sources.size === 1 ? sources.values().next().value : null;
});
</script>
<template>
  <label class="field"
    ><span>{{ ui.editor.findSection }}</span
    ><input
      v-model="query"
      name="destination-query"
      type="search"
      autocomplete="off"
      :placeholder="ui.editor.sectionQuery"
  /></label>
  <div class="destinations" id="destinations">
    <button
      v-for="section in choices"
      :key="section.id"
      class="btn destination"
      type="button"
      data-action="destination"
      :data-section="section.id"
      :disabled="current === section.id"
      @click="moveToSection(section.id)"
    >
      <AppIcon name="folder" /><span
        >{{ section.name
        }}<small
          >{{ ui.common.linkCount(section.links.length)
          }}<template v-if="section.private"> · {{ ui.common.private }}</template></small
        ></span
      >
      <em>{{ current === section.id ? ui.editor.current : ui.editor.moveHere }}</em>
    </button>
    <p v-if="!choices.length" class="empty">{{ ui.editor.noSection }}</p>
  </div>
</template>
