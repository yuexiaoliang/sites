<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { commit } from '../collection.ts';
import { ui } from '../i18n.ts';
import { locate } from '../state.ts';
import { closeDialog, openDialog } from './dialog.ts';
import { deleteItem } from './delete.ts';
import { stepLink } from '../board/move.ts';
import { visitorCanSee } from '../board/visibility.ts';
import { startSelection } from '../board/selection.ts';
import AppIcon from '../components/AppIcon.vue';
const { id } = defineProps<{ id: string }>();
const found = locate(id);
const visible = found && visitorCanSee(found.section, found.link);
const visibilityAction = computed(() => {
  const { editor } = ui.value;
  if (found?.section.private) return visible ? editor.unshareLink : editor.shareLink;
  return visible ? editor.privateLink : editor.restoreLink;
});
const index = found?.section.links.findIndex((link) => link.id === id);
const confirming = ref(false);
const shareButton = useTemplateRef('shareButton');
const cancelButton = useTemplateRef('cancelButton');

async function confirmSharing(show: boolean) {
  confirming.value = show;
  await nextTick();
  (show ? cancelButton : shareButton).value?.focus({ preventScroll: true });
}

async function setSharing(makePublic: boolean) {
  if (!found) return;
  const { section, link } = found;
  await closeDialog();
  const { feedback } = ui.value;
  const message = section.private
    ? makePublic
      ? feedback.shared
      : feedback.unshared
    : makePublic
      ? feedback.restoredLink
      : feedback.privateLink;
  commit(() => {
    if (makePublic && section.private) link.shared = true;
    else delete link.shared;
    if (!makePublic && !section.private) link.private = true;
    else delete link.private;
  }, message(link.name));
}
</script>
<template>
  <div v-if="found && confirming" class="share-confirm">
    <p id="share-message">{{ ui.editor.shareHint }}</p>
    <div class="share-details">
      <span>{{ found.link.url }}</span>
      <p v-if="found.link.desc">{{ found.link.desc }}</p>
    </div>
    <div class="share-buttons">
      <button type="button" ref="cancelButton" class="btn" @click="confirmSharing(false)">
        {{ ui.common.cancel }}
      </button>
      <button
        type="button"
        class="btn btn--primary"
        data-action="confirm-share"
        aria-describedby="share-message"
        @click="setSharing(true)"
      >
        {{ ui.editor.confirmShare }}
      </button>
    </div>
  </div>
  <div v-else-if="found" class="action-list">
    <button
      type="button"
      class="btn sheet-action action-primary"
      data-action="move"
      :data-id="id"
      @click="openDialog({ type: 'move', ids: [id] })"
    >
      <AppIcon name="arrow" /> {{ ui.editor.moveToSection }}
    </button>
    <button
      type="button"
      class="btn sheet-action"
      data-action="edit-link"
      :data-id="id"
      @click="openDialog({ type: 'link', id })"
    >
      <AppIcon name="edit" /> {{ ui.editor.editDetails }}
    </button>
    <button
      ref="shareButton"
      type="button"
      class="btn sheet-action"
      data-action="share-link"
      @click="visible ? setSharing(false) : confirmSharing(true)"
    >
      <AppIcon :name="visible ? 'lock' : 'globe'" />
      {{ visibilityAction }}
    </button>
    <button
      type="button"
      class="btn sheet-action"
      data-action="select"
      :data-id="id"
      @click="startSelection(id)"
    >
      <AppIcon name="check" /> {{ ui.editor.multi }}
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
        {{ ui.editor.earlier }}
      </button>
      <button
        type="button"
        class="btn sheet-action"
        data-action="link-down"
        :data-id="id"
        :disabled="index === found.section.links.length - 1"
        @click="stepLink(id, 1)"
      >
        {{ ui.editor.later }}
      </button>
    </div>
    <button
      class="btn sheet-action btn--danger"
      type="button"
      data-action="delete"
      @click="deleteItem({ type: 'actions', id })"
    >
      {{ ui.editor.deleteLink }}
    </button>
  </div>
</template>

<style scoped>
.share-confirm {
  display: grid;
  gap: 16px;
  font-size: 14px;
  line-height: 1.6;
}
.share-confirm p {
  margin: 0;
}
.share-details {
  display: grid;
  gap: 6px;
  padding: 14px;
  background: var(--surface-2);
  border-radius: 10px;
  overflow-wrap: anywhere;
  font-size: 13px;
}
.share-details p {
  white-space: pre-wrap;
  color: var(--text-2);
}
.share-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.share-buttons .btn {
  min-height: 44px;
  padding-inline: 18px;
  font-size: 13px;
}
</style>
