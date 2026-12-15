<script setup lang="ts">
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
    ><span>搜索目标板块</span
    ><input
      v-model="query"
      name="destination-query"
      type="search"
      autocomplete="off"
      placeholder="输入板块名称…"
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
          >{{ section.links.length }} 个链接 · {{ section.private ? '私密' : '公开' }}</small
        ></span
      >
      <em>{{ current === section.id ? '当前板块' : '移到这里' }}</em>
    </button>
    <p v-if="!choices.length" class="empty">没有匹配的板块。</p>
  </div>
</template>
