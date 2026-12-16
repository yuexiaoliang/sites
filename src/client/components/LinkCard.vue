<script setup lang="ts">
import { ui } from '../i18n.ts';
import { computed, watch, useTemplateRef } from 'vue';
import type { Link } from '../../shared/collection.ts';
import { state } from '../state.ts';
import { toggleSelection } from '../board/selection.ts';
import { openDialog } from '../editor/dialog.ts';
import { nameHue, safeHref } from '../ui/elements.ts';
import { animate, onScreen } from '../ui/motion.ts';
import AppIcon from './AppIcon.vue';

const { link, sectionId, isPrivate } = defineProps<{
  link: Link;
  sectionId: string;
  isPrivate: boolean;
}>();
const selected = computed(() => state.selected.has(link.id));
const card = useTemplateRef('card');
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
    :class="{ 'is-selected': selected }"
    :data-link-id="link.id"
    :data-drop-section="sectionId"
  >
    <label v-if="state.selecting" class="card-select">
      <input
        type="checkbox"
        :data-select="link.id"
        :aria-label="ui.board.selectLink(link.name)"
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
      :aria-label="ui.board.dragLink(link.name)"
      :title="ui.board.linkGrip"
    >
      <AppIcon name="grip" />
    </button>
    <component
      :is="state.selecting ? 'button' : 'a'"
      class="card-link"
      :aria-label="state.selecting ? ui.board.selectLink(link.name) : ui.board.visit(link.name)"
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
      <span class="avatar" :style="{ '--hue': nameHue(link.name) }" aria-hidden="true">{{
        Array.from(link.name)[0]?.toUpperCase()
      }}</span>
      <span class="card-meta"
        ><strong>{{ link.name }}</strong
        ><span>{{ description }}</span></span
      >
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
      :aria-label="ui.board.more(link.name)"
      @click="openDialog({ type: 'actions', id: link.id })"
    >
      ···
    </button>
  </article>
</template>
