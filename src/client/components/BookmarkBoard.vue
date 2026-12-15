<script setup lang="ts">
import { ui } from '../i18n.ts';
import { computed } from 'vue';
import { visibleSections, collectionQuery, total, state } from '../state.ts';
import { openDialog, addLink } from '../editor/dialog.ts';
import { sharedCount } from '../board/visibility.ts';
import { filterSection } from '../board/layout.ts';
import { feedback } from '../ui/feedback.ts';
import { retry } from '../actions.ts';
import LinkCard from './LinkCard.vue';
import AppIcon from './AppIcon.vue';

defineProps<{ welcome: boolean }>();
const sharedCounts = computed(
  () => new Map(state.data.sections.map((section) => [section.id, sharedCount(section)])),
);
const tabs = computed(() => [
  { id: 'all', name: ui.value.board.all, private: false, count: total() },
  ...state.data.sections.map(({ id, name, links, private: isPrivate }) => ({
    id,
    name,
    private: isPrivate,
    count: links.length,
  })),
]);
</script>
<template>
  <nav class="tabs" id="tabs" :aria-label="ui.board.filter" :hidden="welcome">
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
      <AppIcon
        v-if="state.admin && tab.private"
        :name="sharedCounts.get(tab.id) ? 'globe' : 'lock'"
      />{{ tab.name }}<small>{{ tab.count }}</small>
    </button>
  </nav>
  <div class="notice notice--error" id="status" role="alert" :hidden="!feedback.error">
    <span id="status-message">{{ feedback.error }}</span>
    <button class="btn btn--ghost" type="button" data-action="retry" @click="retry">
      {{ state.conflict ? ui.common.reload : ui.common.retry }}
    </button>
  </div>
  <main class="board" id="main" tabindex="-1" :aria-label="ui.board.main">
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
            :aria-label="ui.board.dragSection(section.name)"
            :title="ui.board.sectionGrip"
            :disabled="state.data.sections.length < 2"
          >
            <AppIcon name="grip" />
          </button>
          <span>{{ section.name }}</span><small>{{ section.links.length }}</small>
          <template v-if="state.admin">
            <span v-if="section.private && sharedCounts.get(section.id)" class="public-badge">{{
              ui.board.sharedCount(sharedCounts.get(section.id)!)
            }}</span>
            <span v-else-if="section.private" class="private-badge"
              ><AppIcon name="lock" />{{ ui.common.private }}</span
            >
            <span v-else class="public-badge">{{ ui.common.public }}</span>
          </template>
        </h2>
        <div v-if="state.admin" class="group__tools">
          <button
            type="button"
            class="btn icon-btn"
            data-action="add-link"
            :data-section="section.id"
            :aria-label="ui.board.addTo(section.name)"
            @click="addLink(section.id)"
          >
            <AppIcon name="plus" />
          </button>
          <button
            type="button"
            class="btn icon-btn"
            data-action="edit-section"
            :data-section="section.id"
            :aria-label="ui.board.edit(section.name)"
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
          {{ ui.board.drop }}
        </button>
      </div>
    </section>
  </main>
  <p class="empty" id="empty" :hidden="!state.ready || welcome || visibleSections.length > 0">
    {{ collectionQuery() ? ui.board.noMatch : ui.board.empty }}
  </p>
</template>
