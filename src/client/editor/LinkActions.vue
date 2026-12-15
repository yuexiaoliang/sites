<script setup lang="ts">
import { locate } from '../state.ts';
import { openDialog } from './dialog.ts';
import { deleteItem } from './delete.ts';
import { stepLink } from '../board/move.ts';
import { startSelection } from '../board/selection.ts';
import AppIcon from '../components/AppIcon.vue';
const { id } = defineProps<{ id: string }>();
const found = locate(id);
const index = found?.section.links.findIndex((link) => link.id === id);
</script>
<template>
  <div v-if="found" class="action-list">
    <button
      type="button"
      class="btn sheet-action action-primary"
      data-action="move"
      :data-id="id"
      @click="openDialog({ type: 'move', ids: [id] })"
    >
      <AppIcon name="arrow" /> 移动到其他板块
    </button>
    <button
      type="button"
      class="btn sheet-action"
      data-action="edit-link"
      :data-id="id"
      @click="openDialog({ type: 'link', id })"
    >
      <AppIcon name="edit" /> 编辑详情
    </button>
    <button
      type="button"
      class="btn sheet-action"
      data-action="select"
      :data-id="id"
      @click="startSelection(id)"
    >
      <AppIcon name="check" /> 选择多个链接
    </button>
    <div class="reorder-actions">
      <button
        type="button"
        class="btn sheet-action"
        data-action="link-up"
        :data-id="id"
        :disabled="index === 0"
        @click="stepLink(id, -1)"
      >
        ↑ 向前移
      </button>
      <button
        type="button"
        class="btn sheet-action"
        data-action="link-down"
        :data-id="id"
        :disabled="index === found.section.links.length - 1"
        @click="stepLink(id, 1)"
      >
        ↓ 向后移
      </button>
    </div>
    <button
      class="btn sheet-action btn--danger"
      type="button"
      data-action="delete"
      @click="deleteItem({ type: 'actions', id })"
    >
      删除链接
    </button>
  </div>
</template>
