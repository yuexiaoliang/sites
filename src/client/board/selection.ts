import { ui } from '../i18n.ts';
import { closeDialog } from '../editor/dialog.ts';
import { state, visibleSections } from '../state.ts';
import { speak } from '../ui/feedback.ts';

async function startSelection(id?: string) {
  await closeDialog();
  state.selecting = true;
  if (id) state.selected.add(id);

  speak(ui.value.board.selectionMode);
}

function toggleSelection(id: string) {
  if (state.selected.has(id)) state.selected.delete(id);
  else state.selected.add(id);

  speak(ui.value.board.announceSelection(state.selected.size));
}

function clearSelection() {
  state.selecting = false;
  state.selected.clear();
}

function selectVisible() {
  const links = visibleSections.value.flatMap((s) => s.links),
    all = links.every((l) => state.selected.has(l.id));
  links.forEach((l) => (all ? state.selected.delete(l.id) : state.selected.add(l.id)));

  speak(ui.value.board.announceSelection(state.selected.size));
}

export { clearSelection, selectVisible, startSelection, toggleSelection };
