import { closeDialog } from '../editor/dialog.ts';
import { state, visibleSections } from '../state.ts';
import { speak } from '../ui/feedback.ts';

async function startSelection(id?: string) {
  await closeDialog();
  state.selecting = true;
  if (id) state.selected.add(id);

  speak('已进入多选，选择后可以批量移动');
}

function toggleSelection(id: string) {
  if (state.selected.has(id)) state.selected.delete(id);
  else state.selected.add(id);

  speak(`已选择 ${state.selected.size} 个链接`);
}

function clearSelection() {
  state.selecting = false;
  state.selected.clear();
}

function selectVisible() {
  const links = visibleSections.value.flatMap((s) => s.links),
    all = links.every((l) => state.selected.has(l.id));
  links.forEach((l) => (all ? state.selected.delete(l.id) : state.selected.add(l.id)));

  speak(`已选择 ${state.selected.size} 个链接`);
}

export { clearSelection, selectVisible, startSelection, toggleSelection };
