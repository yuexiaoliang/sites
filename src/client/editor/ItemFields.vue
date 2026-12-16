<script setup lang="ts">
import { ui } from '../i18n.ts';
import { ref, computed } from 'vue';
import { state, locate, engines, type EditView } from '../state.ts';
import { openDialog } from './dialog.ts';
import { buildUrl } from '../../shared/search.ts';
import { stepSection } from '../board/move.ts';

const { view } = defineProps<{ view: EditView }>();
const found = view.type === 'link' && view.id ? locate(view.id) : null;
const section =
  view.type === 'section' ? state.data.sections.find((item) => item.id === view.id) : null;
const engine = view.type === 'engine' ? engines().find((item) => item.id === view.id) : null;
const name = ref(section?.name ?? engine?.name ?? found?.link.name ?? '');
const url = ref(engine?.url ?? found?.link.url ?? '');
const description = ref(found?.link.desc ?? '');
const isPrivate = ref(section?.private ?? true);
const index = computed(() => (section ? state.data.sections.indexOf(section) : -1));
const destination = ref(
  view.type === 'link' ? (view.sectionId ?? found?.section.id ?? state.data.sections[0]?.id) : '',
);
const visibility = ref(found?.link.private ? 'private' : found?.link.shared ? 'shared' : '');
const destinationPrivate = computed(
  () => state.data.sections.find((item) => item.id === destination.value)?.private,
);
const override = computed(() => (destinationPrivate.value ? 'shared' : 'private'));
const overrideChecked = computed({
  get: () => visibility.value === override.value,
  set: (checked: boolean) => {
    visibility.value = checked ? override.value : '';
  },
});
const visibilityLabel = computed(() =>
  destinationPrivate.value ? ui.value.editor.shareLink : ui.value.editor.privateLink,
);
const preview = computed(() => {
  try {
    return buildUrl(
      { name: name.value || ui.value.engines.preview, url: url.value },
      ui.value.engines.sample,
    );
  } catch {
    return ui.value.engines.previewHint;
  }
});
</script>
<template>
  <button
    v-if="view.type === 'engine'"
    type="button"
    class="btn btn--text engine-back"
    data-action="manage-engines"
    @click="openDialog({ type: 'engines' })"
  >
    {{ ui.engines.back }}
  </button>
  <label class="field">
    <span>{{ view.type === 'section' ? ui.editor.sectionName : ui.common.name }}</span>
    <input
      v-model="name"
      name="name"
      required
      :maxlength="view.type === 'engine' ? 80 : 120"
      autocomplete="off"
      :placeholder="
        view.type === 'section'
          ? ui.editor.sectionPlaceholder
          : view.type === 'engine'
            ? ui.editor.enginePlaceholder
            : ui.editor.linkPlaceholder
      "
    />
  </label>
  <template v-if="view.type === 'link'">
    <label class="field"
      ><span>{{ ui.editor.url }}</span
      ><input
        v-model="url"
        name="url"
        required
        inputmode="url"
        autocapitalize="off"
        spellcheck="false"
        placeholder="https://example.com"
    /></label>
    <label class="field"
      ><span>{{ ui.editor.destination }}</span>
      <select v-model="destination" name="section">
        <option v-for="item in state.data.sections" :key="item.id" :value="item.id">
          {{ item.name }}{{ item.private ? ' · ' + ui.common.private : '' }}
        </option>
      </select>
    </label>
    <input type="hidden" name="visibility" :value="visibility" />
    <label class="privacy-option">
      <input
        v-model="overrideChecked"
        type="checkbox"
        :aria-label="visibilityLabel"
        aria-describedby="visibility-hint"
      />
      <span
        ><strong>{{ visibilityLabel }}</strong
        ><small id="visibility-hint">{{
          destinationPrivate ? ui.editor.shareHint : ui.editor.privateLinkHint
        }}</small></span
      >
    </label>
    <label class="field"
      ><span
        >{{ ui.editor.note }} <small>{{ ui.editor.optional }}</small></span
      ><textarea
        v-model="description"
        name="desc"
        rows="3"
        :placeholder="ui.editor.notePlaceholder"
      ></textarea>
    </label>
  </template>
  <template v-else-if="view.type === 'section'">
    <label class="privacy-option"
      ><input v-model="isPrivate" type="checkbox" name="private" value="on" />
      <span
        ><strong>{{ ui.editor.privacy }}</strong
        ><small>{{ ui.editor.privacyHint }}</small></span
      >
    </label>
    <div v-if="section" class="section-order">
      <span>{{ ui.editor.sectionOrder }}</span>
      <button
        type="button"
        class="btn"
        data-action="section-up"
        :disabled="index === 0"
        @click="stepSection(-1)"
      >
        {{ ui.editor.up }}
      </button>
      <button
        type="button"
        class="btn"
        data-action="section-down"
        :disabled="index === state.data.sections.length - 1"
        @click="stepSection(1)"
      >
        {{ ui.editor.down }}
      </button>
    </div>
  </template>
  <template v-else>
    <label class="field"
      ><span>{{ ui.engines.url }}</span
      ><textarea
        v-model="url"
        name="url"
        rows="3"
        required
        inputmode="url"
        autocapitalize="off"
        spellcheck="false"
        placeholder="https://example.com/search?q={query}"
      ></textarea>
    </label>
    <p class="engine-help">
      {{ ui.engines.helpBefore }} <code>{query}</code> {{ ui.engines.helpAfter }}
    </p>
    <div class="engine-preview">
      <span>{{ ui.engines.previewLabel }}</span><output id="engine-preview">{{ preview }}</output>
    </div>
    <p v-if="engine && engines().length < 2" class="engine-help">{{ ui.engines.last }}</p>
  </template>
</template>
