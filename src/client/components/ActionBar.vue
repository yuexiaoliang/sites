<script setup lang="ts">
import { ui } from '../i18n.ts';
import { state } from '../state.ts';
import { openDialog, addArticle, addLink } from '../editor/dialog.ts';
import { startSelection, selectVisible, clearSelection } from '../board/selection.ts';
import { undo } from '../collection.ts';
import AppIcon from './AppIcon.vue';
</script>
<template>
  <nav
    class="actionbar"
    id="actionbar"
    :aria-label="ui.board.actions"
    :hidden="!state.admin"
    :data-mode="state.selecting ? 'selection' : 'normal'"
  >
    <template v-if="state.admin && state.selecting">
      <strong>{{ ui.board.selected(state.selected.size) }}</strong>
      <button
        type="button"
        class="btn btn--text"
        data-action="select-visible"
        @click="selectVisible"
      >
        {{ ui.common.selectAll }}
      </button>
      <button
        type="button"
        class="btn btn--primary"
        data-action="move"
        :disabled="!state.selected.size"
        @click="openDialog({ type: 'move', ids: [...state.selected] })"
      >
        <AppIcon name="arrow" /> {{ ui.common.moveTo }}
      </button>
      <button
        type="button"
        class="btn btn--text"
        data-action="end-selection"
        @click="clearSelection"
      >
        {{ ui.common.cancel }}
      </button>
    </template>
    <template v-else-if="state.admin">
      <button
        type="button"
        class="btn btn--primary"
        data-action="add-link"
        :aria-label="ui.editor.addLink"
        @click="addLink()"
      >
        <AppIcon name="plus" /> {{ ui.common.link }}
      </button>
      <button
        type="button"
        class="btn"
        data-action="add-article"
        :aria-label="ui.editor.addArticle"
        @click="addArticle"
      >
        <AppIcon name="book" /> {{ ui.common.article }}
      </button>
      <button type="button" class="btn" data-action="select" @click="startSelection()">
        {{ ui.common.select }}
      </button>
      <button
        type="button"
        class="btn"
        data-action="add-section"
        :aria-label="ui.board.newSection"
        @click="openDialog({ type: 'section' })"
      >
        {{ ui.common.section }}
      </button>
      <button
        type="button"
        class="btn"
        data-action="undo"
        :disabled="!state.history.length"
        @click="undo"
      >
        <AppIcon name="undo" /> {{ ui.common.undo }}
      </button>
    </template>
  </nav>
</template>
