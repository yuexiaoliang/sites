<script setup lang="ts">
import { ui } from '../i18n.ts';
import { computed, ref } from 'vue';
import { type Dialog, state, engines } from '../state.ts';
import { closeDialog } from './dialog.ts';
import { deleteItem } from './delete.ts';
import { useEditorForm } from './forms.ts';
import { editorCopy } from './copy.ts';
import CredentialFields from './CredentialFields.vue';
import ItemFields from './ItemFields.vue';
import EngineList from './EngineList.vue';
import LinkActions from './LinkActions.vue';
import DestinationPicker from './DestinationPicker.vue';

const props = defineProps<{ view: Dialog }>();
const copy = computed(() => editorCopy(props.view));
const { save, submitting, error, reportInvalid, clearInvalid } = useEditorForm(props.view);
const confirmDelete = ref(false);
const size = computed(() => {
  const view = props.view;
  return view.type === 'section'
    ? (state.data.sections.find((s) => s.id === view.id)?.links.length ?? 0)
    : 0;
});
const submitLabel = computed(() => {
  switch (props.view.type) {
    case 'login':
      return ui.value.account.signIn;
    case 'setup':
      return ui.value.account.setupAndLogin;
    case 'password':
      return ui.value.account.updatePassword;
    default:
      return ui.value.common.save;
  }
});
function remove() {
  const view = props.view;
  if (!('id' in view) || !view.id) return;
  if (size.value && !confirmDelete.value) {
    confirmDelete.value = true;
    return;
  }
  deleteItem(view);
}
</script>
<template>
  <button
    class="editor__scrim"
    type="button"
    data-action="close"
    :aria-label="ui.editor.close"
    @click="closeDialog"
  ></button>
  <aside
    class="editor__panel"
    id="editor-panel"
    :data-view="view.type"
    role="dialog"
    aria-modal="true"
    aria-labelledby="editor-title"
    aria-describedby="editor-description"
    tabindex="-1"
  >
    <div class="editor__handle" aria-hidden="true"></div>
    <header class="editor__header">
      <h2 id="editor-title">{{ copy[0] }}</h2>
      <button
        class="icon-btn"
        type="button"
        data-action="close"
        :aria-label="ui.common.close"
        @click="closeDialog"
      >
        ×
      </button>
    </header>
    <p id="editor-description">{{ copy[1] }}</p>
    <form
      id="editor-form"
      method="post"
      @submit.prevent="save"
      @invalid.capture.prevent="reportInvalid"
      @input="clearInvalid"
    >
      <div class="editor__content" id="editor-fields">
        <LinkActions v-if="view.type === 'actions'" :id="view.id" />
        <DestinationPicker v-else-if="view.type === 'move'" :ids="view.ids" />
        <EngineList v-else-if="view.type === 'engines'" />
        <ItemFields
          v-else-if="view.type === 'engine' || view.type === 'section' || view.type === 'link'"
          :view="view"
        />
        <CredentialFields v-else :mode="view.type" />
      </div>
      <p id="editor-error" class="editor__error" role="alert" :hidden="!error">{{ error }}</p>
      <div
        class="editor__footer"
        id="editor-footer"
        :hidden="['actions', 'engines', 'move'].includes(view.type)"
      >
        <button
          class="btn btn--danger"
          type="button"
          data-action="delete"
          id="editor-delete"
          :hidden="!('id' in view && view.id)"
          :disabled="view.type === 'engine' && engines().length < 2"
          @click="remove"
        >
          {{ confirmDelete ? ui.editor.confirmDelete(size) : ui.common.remove }}
        </button>
        <span></span>
        <button class="btn btn--ghost" type="button" data-action="close" @click="closeDialog">
          {{ ui.common.cancel }}
        </button>
        <button class="btn btn--primary" type="submit" id="editor-save" :disabled="submitting">
          {{ submitLabel }}
        </button>
      </div>
    </form>
  </aside>
</template>
