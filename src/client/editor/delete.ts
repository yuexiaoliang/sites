import { ui } from '../i18n.ts';
import { commit } from '../collection.ts';
import { engines, state, locate, type EditView } from '../state.ts';
import { closeDialog } from './dialog.ts';

export async function deleteItem({ id, type }: EditView | { type: 'actions'; id: string }) {
  if (!id) return;
  if (type === 'engine') {
    const engine = engines().find((entry) => entry.id === id);
    if (!engine || engines().length < 2) return;
    await closeDialog();
    commit(() => {
      state.data.searchEngines = engines().filter((entry) => entry.id !== id);
    }, ui.value.engines.deleted(engine.name));
    return;
  }
  const section = state.data.sections.find((item) => item.id === id);
  const found = locate(id);
  const name = section?.name ?? found?.link.name;
  if (!name) return;
  await closeDialog();
  commit(() => {
    if (section) {
      state.data.sections = state.data.sections.filter((s) => s.id !== id);
      if (state.active === id) state.active = 'all';
    } else if (found) {
      found.section.links = found.section.links.filter((link) => link.id !== id);
    }
    for (const selected of state.selected) if (!locate(selected)) state.selected.delete(selected);
  }, ui.value.feedback.deleted(name));
}
