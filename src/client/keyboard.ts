import { ui } from './i18n.ts';
import { pointer } from './drag/state.ts';
import { nextTick } from 'vue';
import { moveLinks } from './board/move.ts';
import { commit, undo } from './collection.ts';
import { cancelPendingTouchDrag } from './drag/gestures.ts';
import { endDrag } from './drag/links.ts';
import { endSectionDrag } from './drag/sections.ts';
import { closeDialog, openDialog } from './editor/dialog.ts';
import { setSearchQuery } from './search/events.ts';
import { hideSearchHelp, searchHelpOpen } from './search/help.ts';
import { locate, state } from './state.ts';
import { $ } from './ui/elements.ts';

function bindKeyboard() {
  document.addEventListener('keydown', (event) => {
    if (!(event.target instanceof Element)) return;
    cancelPendingTouchDrag();
    if (event.key === 'Escape' && searchHelpOpen) {
      event.preventDefault();
      hideSearchHelp();
      return;
    }
    if (pointer.sectionDrag?.active) {
      if (event.key === 'Escape') {
        event.preventDefault();
        endSectionDrag(false);
      }
      if (event.key === 'Tab' || event.key.startsWith('Arrow')) event.preventDefault();
      return;
    }
    if (pointer.drag && event.key === 'Escape') {
      event.preventDefault();
      endDrag(false);
      return;
    }
    if (!$('#editor').hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDialog();
      }
      if (event.key === 'Tab') {
        const nodes = [
          ...$('#editor-panel').querySelectorAll<HTMLButtonElement | HTMLInputElement>(
            'button,input,select,textarea',
          ),
        ].filter((node) => !node.disabled && node.offsetParent !== null);
        const onPanel = document.activeElement === $('#editor-panel');
        if (event.shiftKey && (onPanel || document.activeElement === nodes[0])) {
          event.preventDefault();
          nodes.at(-1)?.focus();
        } else if (!event.shiftKey && (onPanel || document.activeElement === nodes.at(-1))) {
          event.preventDefault();
          nodes[0]?.focus();
        }
      }
      return;
    }
    const sectionHandle = event.target.closest<HTMLElement>('[data-section-grip]');
    if (sectionHandle && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const id = sectionHandle.dataset.sectionGrip!,
        index = state.data.sections.findIndex((section) => section.id === id);
      const next = index + (event.key === 'ArrowUp' ? -1 : 1);
      if (next >= 0 && next < state.data.sections.length) {
        const name = state.data.sections[index].name;
        commit(
          () => {
            [state.data.sections[index], state.data.sections[next]] = [
              state.data.sections[next],
              state.data.sections[index],
            ];
          },
          ui.value.board.sectionMoved(name),
          true,
          id,
        );
      }
      return;
    }
    const handle = event.target.closest<HTMLElement>('[data-grip]');
    if (handle && (event.key.startsWith('Arrow') || event.key === 'Enter')) {
      event.preventDefault();
      const id = handle.dataset.grip!,
        { section } = locate(id)!;
      if (event.key === 'Enter') {
        openDialog({ type: 'move', ids: [id] });
        return;
      }
      if (event.shiftKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        const next = state.data.sections.indexOf(section) + (event.key === 'ArrowLeft' ? -1 : 1);
        if (state.data.sections[next]) moveLinks([id], state.data.sections[next].id);
      } else {
        const index = section.links.findIndex((l) => l.id === id),
          next = index + (['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1);
        if (next >= 0 && next < section.links.length)
          moveLinks([id], section.id, section.links[next + (next > index ? 1 : 0)]?.id || null);
      }
      nextTick(() =>
        [...document.querySelectorAll<HTMLElement>('#main [data-grip]')]
          .find((node) => node.dataset.grip === id)
          ?.focus({ preventScroll: true }),
      );
      return;
    }
    if (event.target.closest('input,textarea,select,[contenteditable]')) return;
    if (event.key === '/') {
      event.preventDefault();
      setSearchQuery('/');
      $('#search').focus();
    }
    if (
      (event.metaKey || event.ctrlKey) &&
      event.key.toLowerCase() === 'z' &&
      state.history.length
    ) {
      event.preventDefault();
      undo();
    }
  });
}

export { bindKeyboard };
