import type { Section } from '../../shared/collection.ts';
import { commit } from '../collection.ts';
import { closeDialog } from '../editor/dialog.ts';
import { locate, state } from '../state.ts';

function allowMove(ids: string[], target: Section) {
  const count = ids.filter((id) => locate(id)?.section.private).length;
  return (
    target.private ||
    !count ||
    window.confirm(
      `移到「${target.name}」后，${count} 个私密链接和备注将对所有访客公开。继续移动吗？`,
    )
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
      target.links.splice(index < 0 ? target.links.length : index, 0, ...links);
      state.selected.clear();
      state.selecting = false;
    },
    from === targetId && ids.length === 1
      ? `已调整「${links[0].name}」的位置`
      : `已将${links.length > 1 ? ` ${links.length} 个链接` : `「${links[0].name}」`}移到「${target.name}」`,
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
  }, '已调整板块顺序');
}

export { allowMove, moveLinks, moveToSection, stepLink, stepSection };
