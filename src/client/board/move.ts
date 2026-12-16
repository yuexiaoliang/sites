import { ui } from '../i18n.ts';
import type { Section } from '../../shared/collection.ts';
import { visitorCanSee, type LinkVisibility } from './visibility.ts';
import { commit } from '../collection.ts';
import { closeDialog } from '../editor/dialog.ts';
import { locate, state } from '../state.ts';

function allowMove(ids: string[], target: Section, edited?: LinkVisibility) {
  const sources = ids.map(locate).filter((item) => item !== null);
  const arrivingVisible = sources.filter(
    ({ section, link }) => section.id !== target.id && visitorCanSee(target, edited ?? link),
  );
  if (!arrivingVisible.length) return true;
  if (!target.private) {
    const count = arrivingVisible.filter(
      ({ section, link }) => !visitorCanSee(section, link),
    ).length;
    return !count || window.confirm(ui.value.board.confirmMove(target.name, count));
  }
  return (
    target.links.some((link) => visitorCanSee(target, link)) ||
    window.confirm(ui.value.board.shareDestination(target.name))
  );
}

function moveLinks(ids: string[], targetId: string, beforeId: string | null = null) {
  const target = state.data.sections.find((s) => s.id === targetId);
  const links = ids.map((id) => locate(id)?.link).filter((link) => link !== undefined);
  if (
    !target ||
    !links.length ||
    (beforeId !== null && ids.includes(beforeId)) ||
    !allowMove(ids, target)
  )
    return;
  const from = locate(links[0].id)!.section.id;
  commit(
    () => {
      for (const section of state.data.sections)
        section.links = section.links.filter((l) => !ids.includes(l.id));
      const index = beforeId
        ? target.links.findIndex((l) => l.id === beforeId)
        : target.links.length;
      if (!target.private) for (const link of links) delete link.shared;
      target.links.splice(index < 0 ? target.links.length : index, 0, ...links);
      state.selected.clear();
      state.selecting = false;
    },
    from === targetId && ids.length === 1
      ? ui.value.board.reordered(links[0].name)
      : links.length > 1
        ? ui.value.board.movedMany(links.length, target.name)
        : ui.value.board.movedOne(links[0].name, target.name),
  );
}

async function moveToSection(sectionId: string) {
  if (state.dialog?.type !== 'move') return;
  const ids = state.dialog.ids;
  await closeDialog();
  moveLinks(ids, sectionId);
}

async function stepLink(id: string, direction: number) {
  const found = locate(id);
  if (!found) return;
  const { section } = found,
    index = section.links.findIndex((l) => l.id === id),
    next = index + direction;
  if (next < 0 || next >= section.links.length) return;
  await closeDialog();
  moveLinks([id], section.id, section.links[next + (next > index ? 1 : 0)]?.id || null);
}

function stepSection(direction: number) {
  if (state.dialog?.type !== 'section') return;
  const { id } = state.dialog;
  const index = state.data.sections.findIndex((s) => s.id === id),
    next = index + direction;
  if (next < 0 || next >= state.data.sections.length) return;
  commit(() => {
    [state.data.sections[index], state.data.sections[next]] = [
      state.data.sections[next],
      state.data.sections[index],
    ];
  }, ui.value.board.orderChanged);
}

export { allowMove, moveLinks, moveToSection, stepLink, stepSection };
