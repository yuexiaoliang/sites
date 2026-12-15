<script setup lang="ts">
import { state } from '../state.ts';
import { openDialog, addLink } from '../editor/dialog.ts';
import { startSelection, selectVisible, clearSelection } from '../board/selection.ts';
import { undo } from '../collection.ts';
import AppIcon from './AppIcon.vue';
</script>
<template>
  <nav
    class="actionbar"
    id="actionbar"
    aria-label="收藏操作"
    :hidden="!state.admin"
    :data-mode="state.selecting ? 'selection' : 'normal'"
  >
    <template v-if="state.admin && state.selecting">
      <strong>已选 {{ state.selected.size }} 项</strong>
      <button
        type="button"
        class="btn btn--text"
        data-action="select-visible"
        @click="selectVisible"
      >
        全选
      </button>
      <button
        type="button"
        class="btn btn--primary"
        data-action="move"
        :disabled="!state.selected.size"
        @click="openDialog({ type: 'move', ids: [...state.selected] })"
      >
        <AppIcon name="arrow" /> 移动到
      </button>
      <button
        type="button"
        class="btn btn--text"
        data-action="end-selection"
        @click="clearSelection"
      >
        取消
      </button>
    </template>
    <template v-else-if="state.admin">
      <button
        type="button"
        class="btn btn--primary"
        data-action="add-link"
        aria-label="添加链接"
        @click="addLink()"
      >
        <AppIcon name="plus" /> 添加
      </button>
      <button type="button" class="btn" data-action="select" @click="startSelection()">多选</button>
      <button
        type="button"
        class="btn"
        data-action="add-section"
        aria-label="新建板块"
        @click="openDialog({ type: 'section' })"
      >
        板块
      </button>
      <button
        type="button"
        class="btn"
        data-action="undo"
        :disabled="!state.history.length"
        @click="undo"
      >
        <AppIcon name="undo" /> 撤销
      </button>
    </template>
  </nav>
</template>
