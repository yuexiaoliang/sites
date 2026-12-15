import { ui } from './i18n.ts';
import { nextTick } from 'vue';
import { ApiError, fetchCollection, writeCollection } from './api.ts';
import { followSection, layoutSnapshot, restoreLayout } from './board/layout.ts';
import { resetView, scheduleExpiry } from './session.ts';
import { revealsContent } from './board/visibility.ts';
import { state } from './state.ts';
import { notify, setError, setSaveState } from './ui/feedback.ts';
import { reveal } from './ui/motion.ts';

async function loadData() {
  try {
    const { data, version, serverTime } = await fetchCollection();
    state.admin = data.admin;
    state.needsSetup = data.needsSetup;
    state.version = version;
    state.data = { searchEngines: data.searchEngines, sections: data.sections };
    scheduleExpiry(data.expiresAt, serverTime);
    state.ready = true;
    setError(null);
    setSaveState(state.admin ? 'synced' : 'readOnly', 'synced');
    await nextTick();
    reveal(document.querySelectorAll('#main .group__head, #main .link-card, #main .empty-slot'), {
      distance: 6,
    });
  } catch (error) {
    setError(error);
    setSaveState('offline', 'error');
  }
}

// Revisions count local edits. Only start a second request once the first
// returned its ETag, coalescing intermediate changes into the latest snapshot.
async function flushChanges() {
  while (state.persisted < state.revision) {
    const revision = state.revision;
    setSaveState('saving', 'saving');
    try {
      state.version = await writeCollection(state.data, state.version);
      state.persisted = revision;
      setError(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return resetView();
      if (error instanceof ApiError && (error.status === 412 || error.status === 428)) {
        state.conflict = true;
      }
      setSaveState('failed', 'error');
      setError(error, true);
      return;
    }
  }
  setSaveState('synced', 'synced');
}

function saveData() {
  if (!state.admin || state.conflict) return;
  state.saving ??= flushChanges().finally(() => {
    state.saving = null;
  });
  return state.saving;
}

function commit(mutation: () => void, message: string, record = true, followSectionId?: string) {
  if (!state.admin || state.conflict) return;
  const previous = JSON.stringify(state.data),
    before = followSectionId ? null : layoutSnapshot();
  mutation();
  if (previous === JSON.stringify(state.data)) {
    if (followSectionId) nextTick(() => followSection(followSectionId));
    return;
  }
  if (record) {
    state.history.push(JSON.parse(previous));
    if (state.history.length > 30) state.history.shift();
  }
  state.revision += 1;
  if (before) restoreLayout(before);
  notify(message);
  saveData();
  if (followSectionId) nextTick(() => followSection(followSectionId));
}

function undo() {
  if (state.conflict || !state.admin) return;
  const snapshot = state.history.at(-1);
  if (!snapshot) return;
  const publishing = revealsContent(state.data.sections, snapshot.sections);
  if (publishing && !window.confirm(ui.value.feedback.undoPublish)) return;
  state.history.pop();
  commit(
    () => {
      state.data = snapshot;
      state.selecting = false;
      state.selected.clear();
      if (!state.data.sections.some((s) => s.id === state.active)) state.active = 'all';
    },
    ui.value.feedback.undone,
    false,
  );
}

export { commit, loadData, saveData, undo };
