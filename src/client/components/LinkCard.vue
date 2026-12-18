<script setup lang="ts">
import { ui } from '../i18n.ts';
import { computed, watch, useTemplateRef } from 'vue';
import type { Link, Section } from '../../shared/collection.ts';
import { state } from '../state.ts';
import { toggleSelection } from '../board/selection.ts';
import { openDialog } from '../editor/dialog.ts';
import { linkTitle, nameHue, safeHref } from '../ui/elements.ts';
import { animate, onScreen } from '../ui/motion.ts';
import AppIcon from './AppIcon.vue';

const { link, section, isPrivate } = defineProps<{
  link: Link;
  section: Section;
  isPrivate: boolean;
}>();
const selected = computed(() => state.selected.has(link.id));
const card = useTemplateRef('card');
const article = computed(() => section.layout === 'articles');
const title = computed(() => linkTitle(section, link));
const domain = computed(() => new URL(link.url).hostname);
const description = computed(() => link.desc || link.url.replace(/^https?:\/\//, ''));
watch(
  selected,
  () => {
    const node = card.value;
    if (!node || !onScreen(node)) return;
    animate(
      node.querySelector('.card-select__mark'),
      [{ scale: '.8' }, { scale: '1.12', offset: 0.6 }, { scale: '1' }],
      240,
    );
    if (selected.value)
      animate(
        node.querySelector('.avatar'),
        [{ scale: '.94' }, { scale: '1.04', offset: 0.65 }, { scale: '1' }],
        240,
      );
  },
  { flush: 'post' },
);
function select(event: MouseEvent) {
  if (state.selecting) {
    event.preventDefault();
    toggleSelection(link.id);
  }
}
</script>
<template>
  <article
    ref="card"
    class="link-card"
    :class="{ 'is-selected': selected, 'link-card--article': article }"
    :data-link-id="link.id"
    :data-drop-section="section.id"
  >
    <label v-if="state.selecting" class="card-select">
      <input
        type="checkbox"
        :data-select="link.id"
        :aria-label="ui.board.selectLink(title)"
        :checked="selected"
        @change="toggleSelection(link.id)"
      />
      <span class="card-select__mark" aria-hidden="true"><AppIcon name="check" /></span>
    </label>
    <button
      v-else-if="state.admin"
      type="button"
      class="drag-handle"
      :data-grip="link.id"
      :aria-label="ui.board.dragLink(title)"
      :title="ui.board.linkGrip"
    >
      <AppIcon name="grip" />
    </button>
    <component
      :is="state.selecting ? 'button' : 'a'"
      class="card-link"
      :aria-label="state.selecting ? ui.board.selectLink(title) : ui.board.visit(title)"
      v-bind="
        state.selecting
          ? {
              type: 'button',
              'data-id': link.id,
              'data-action': 'toggle-selection',
              'aria-pressed': selected,
            }
          : { href: safeHref(link.url), target: '_blank', rel: 'noopener noreferrer' }
      "
      @click="select"
    >
      <span v-if="article" class="article-text">
        <strong class="article-title" :title="title">{{ title }}</strong>
        <span class="article-url" :title="domain">{{ domain }}</span>
      </span>
      <template v-else>
        <span class="avatar" :style="{ '--hue': nameHue(link.name) }" aria-hidden="true">{{
          Array.from(link.name)[0]?.toUpperCase()
        }}</span>
        <span class="card-meta">
          <strong :title="link.name">{{ link.name }}</strong>
          <span>{{ description }}</span>
        </span>
      </template>
    </component>
    <span v-if="!state.selecting" class="link-hint" aria-hidden="true"></span>
    <span
      v-if="state.admin && isPrivate"
      class="link-private"
      role="img"
      :aria-label="ui.common.private"
      :title="ui.common.private"
    >
      <AppIcon name="lock" />
    </span>
    <button
      v-if="state.admin && !state.selecting"
      type="button"
      class="btn card-menu"
      :data-id="link.id"
      data-action="link-actions"
      :aria-label="ui.board.more(title)"
      @click="openDialog({ type: 'actions', id: link.id })"
    >
      ···
    </button>
  </article>
</template>
