<script setup lang="ts">
import { computed } from 'vue';
import { visibleSections, collectionQuery, total, state } from '../state.ts';
import { openDialog, addLink } from '../editor/dialog.ts';
import { filterSection } from '../board/layout.ts';
import { feedback } from '../ui/feedback.ts';
import { retry } from '../actions.ts';
import LinkCard from './LinkCard.vue';
import AppIcon from './AppIcon.vue';

defineProps<{ welcome: boolean }>();
const tabs = computed(() => [
  { id: 'all', name: '全部', private: false, count: total() },
  ...state.data.sections.map(({ id, name, links, private: isPrivate }) => ({
    id,
    name,
    private: isPrivate,
    count: links.length,
  })),
]);
</script>
<template>
  <nav class="tabs" id="tabs" aria-label="板块筛选" :hidden="welcome">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      class="tab"
      :class="{ 'is-active': state.active === tab.id }"
      data-action="filter"
      :data-section="tab.id"
      :data-drop-section="tab.id === 'all' ? undefined : tab.id"
      :aria-current="state.active === tab.id ? 'true' : undefined"
      @click="filterSection(tab.id)"
    >
      <AppIcon v-if="state.admin && tab.private" name="lock" />{{ tab.name
      }}<small>{{ tab.count }}</small>
    </button>
  </nav>
  <div class="notice notice--error" id="status" role="alert" :hidden="!feedback.error">
    <span id="status-message">{{ feedback.error }}</span>
    <button class="btn btn--ghost" type="button" data-action="retry" @click="retry">
      {{ state.conflict ? '重新加载' : '重试' }}
    </button>
  </div>
  <main class="board" id="main" tabindex="-1" aria-label="收藏链接">
    <section
      class="group"
      v-for="section in visibleSections"
      :key="section.id"
      :data-section-id="section.id"
      :data-drop-section="section.id"
    >
      <div class="group__head">
        <h2 class="group__title">
          <button
            v-if="state.admin"
            type="button"
            class="section-handle"
            :data-section-grip="section.id"
            :aria-label="'拖动板块 ' + section.name"
            title="拖动板块排序，方向键上下调整"
            :disabled="state.data.sections.length < 2"
          >
            <AppIcon name="grip" />
          </button>
          <span>{{ section.name }}</span><small>{{ section.links.length }}</small>
          <template v-if="state.admin">
            <span v-if="section.private" class="private-badge"><AppIcon name="lock" />私密</span>
            <span v-else class="public-badge">公开</span>
          </template>
        </h2>
        <div v-if="state.admin" class="group__tools">
          <button
            type="button"
            class="btn icon-btn"
            data-action="add-link"
            :data-section="section.id"
            :aria-label="'在 ' + section.name + ' 添加链接'"
            @click="addLink(section.id)"
          >
            <AppIcon name="plus" />
          </button>
          <button
            type="button"
            class="btn icon-btn"
            data-action="edit-section"
            :data-section="section.id"
            :aria-label="'编辑板块 ' + section.name"
            @click="openDialog({ type: 'section', id: section.id })"
          >
            ···
          </button>
        </div>
      </div>
      <div class="grid">
        <LinkCard
          v-for="link in section.links"
          :key="link.id"
          :link="link"
          :section-id="section.id"
        />
        <button
          v-if="state.admin && !section.links.length"
          type="button"
          class="empty-slot"
          data-action="add-link"
          :data-section="section.id"
          @click="addLink(section.id)"
        >
          + 添加或拖入链接
        </button>
      </div>
    </section>
  </main>
  <p class="empty" id="empty" :hidden="!state.ready || welcome || visibleSections.length > 0">
    {{
      collectionQuery()
        ? '没有找到匹配的收藏，试试其他关键词。'
        : '还没有收藏，添加一个链接开始吧。'
    }}
  </p>
</template>
