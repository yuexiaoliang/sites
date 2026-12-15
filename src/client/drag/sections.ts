import { ui } from '../i18n.ts';
import { pointer, type SectionDrag } from '../drag/state.ts';
import { closeLinkHints } from '../board/hints.ts';
import { commit } from '../collection.ts';
import { state } from '../state.ts';
import { background, mobile } from '../ui/elements.ts';
import { speak } from '../ui/feedback.ts';
import { animate } from '../ui/motion.ts';

// The full page stays still while this compact list previews a section order.
// Only pointer-up commits the draft; Escape, pointer cancellation and blur discard it.
function startSectionDrag(event: PointerEvent, handle: HTMLButtonElement) {
  if (
    !state.ready ||
    pointer.drag ||
    pointer.sectionDrag ||
    state.dialog ||
    event.button !== 0 ||
    state.data.sections.length < 2
  )
    return;
  const id = handle.dataset.sectionGrip;
  if (!id || !state.data.sections.some((section) => section.id === id)) return;
  closeLinkHints();
  if (event.pointerType !== 'touch') event.preventDefault();
  handle.focus({ preventScroll: true });
  pointer.sectionDrag = {
    id,
    handle,
    pointerId: event.pointerId,
    touch: event.pointerType === 'touch',
    startX: event.clientX,
    startY: event.clientY,
    x: event.clientX,
    y: event.clientY,
    scrollY: window.scrollY,
    order: state.data.sections.map((section) => section.id),
    active: false,
    ending: false,
    hasMoved: false,
    frame: 0,
    originX: 0,
    originY: 0,
    rowHeight: 0,
    rows: new Map(),
    shield: document.createElement('div'),
    popup: document.createElement('div'),
    ghost: document.createElement('div'),
  };
}

function showSectionSorter(drag: SectionDrag) {
  drag.active = true;
  drag.originX = drag.x;
  drag.originY = drag.y;
  drag.rowHeight = drag.touch || mobile() ? 48 : 40;
  const rowHeight = drag.rowHeight,
    index = drag.order.indexOf(drag.id);
  const view = window.visualViewport;
  const bounds = {
    left: (view?.offsetLeft || 0) + 12,
    top: (view?.offsetTop || 0) + 12,
    right: (view?.offsetLeft || 0) + (view?.width || innerWidth) - 12,
    bottom: (view?.offsetTop || 0) + (view?.height || innerHeight) - 12,
  };
  const width = Math.min(264, bounds.right - bounds.left);
  const left = Math.max(bounds.left, Math.min(bounds.right - width, drag.x - 24));
  // Keep the initially picked row under the pointer, including near screen edges.
  const top = Math.max(
    bounds.top,
    Math.min(bounds.bottom - rowHeight - 16, drag.y - (Math.min(index, 3) + 0.5) * rowHeight - 8),
  );
  const bottom = Math.min(
    bounds.bottom,
    Math.max(
      top + rowHeight + 16,
      drag.y + (Math.min(drag.order.length - index - 1, 4) + 0.5) * rowHeight + 8,
    ),
  );
  drag.shield.className = 'section-sorter-shield';
  drag.shield.setAttribute('aria-hidden', 'true');
  drag.popup.className = 'section-sorter';
  drag.popup.setAttribute('role', 'list');
  drag.popup.setAttribute('aria-label', ui.value.board.sortSections);
  drag.popup.tabIndex = -1;
  Object.assign(drag.popup.style, {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${bottom - top}px`,
  });
  drag.popup.style.setProperty('--sort-row-height', `${rowHeight}px`);
  const items = document.createElement('div');
  items.className = 'section-sorter__items';
  items.style.height = `${drag.order.length * rowHeight + 16}px`;
  for (const section of state.data.sections) {
    const row = document.createElement('div');
    row.className = `section-sorter__row${section.id === drag.id ? ' is-picked' : ''}`;
    row.dataset.sortSection = section.id;
    row.setAttribute('role', 'listitem');
    row.textContent = section.name;
    row.style.transform = `translateY(${drag.order.indexOf(section.id) * rowHeight}px)`;
    if (section.id === drag.id) row.setAttribute('aria-current', 'true');
    items.append(row);
    drag.rows.set(section.id, row);
  }
  drag.popup.append(items);
  const section = state.data.sections.find((item) => item.id === drag.id)!;
  drag.ghost.className = 'section-sorter__ghost';
  drag.ghost.textContent = section.name;
  drag.ghost.setAttribute('aria-hidden', 'true');
  Object.assign(drag.ghost.style, {
    left: `${left + 8}px`,
    width: `${width - 16}px`,
    height: `${rowHeight - 4}px`,
  });
  document.body.append(drag.shield, drag.popup, drag.ghost);
  document.body.classList.add('is-sorting-sections');
  background().forEach((node) => {
    node.inert = true;
  });
  drag.popup.scrollTop = index * rowHeight + rowHeight / 2 + 8 - (drag.y - top);
  const picked = drag.rows.get(drag.id)!.getBoundingClientRect();
  drag.popup.scrollTop += picked.top + picked.height / 2 - drag.y;
  drag.popup.focus({ preventScroll: true });
  placeSectionGhost(drag);
  drag.popup.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      drag.hasMoved = true;
      drag.popup.scrollTop += event.deltaY;
      updateSectionDraft(drag);
    },
    { passive: false },
  );
  animate(
    drag.popup,
    [
      { opacity: 0, scale: '.975' },
      { opacity: 1, scale: '1' },
    ],
    180,
  );
  animate(
    drag.ghost,
    [
      { opacity: 0.3, scale: '.97' },
      { opacity: 1, scale: '1' },
    ],
    150,
  );
  speak(ui.value.board.dragging(section.name));
  drag.frame = requestAnimationFrame(sectionSortTick);
}

function placeSectionGhost(drag: SectionDrag) {
  const rect = drag.popup.getBoundingClientRect();
  const height = drag.rowHeight - 4;
  drag.ghost.style.top = `${Math.max(rect.top + 8, Math.min(rect.bottom - height - 8, drag.y - height / 2))}px`;
}

function updateSectionDraft(drag: SectionDrag) {
  if (!drag.hasMoved) return;
  const rect = drag.popup.getBoundingClientRect();
  const index = Math.max(
    0,
    Math.min(
      drag.order.length - 1,
      Math.floor((drag.y - rect.top + drag.popup.scrollTop - 8) / drag.rowHeight),
    ),
  );
  const previous = drag.order.indexOf(drag.id);
  if (index === previous) return;
  drag.order.splice(previous, 1);
  drag.order.splice(index, 0, drag.id);
  drag.order.forEach((id, position) => {
    const row = drag.rows.get(id)!;
    row.style.transform = `translateY(${position * drag.rowHeight}px)`;
    row.setAttribute('aria-posinset', String(position + 1));
    row.setAttribute('aria-setsize', String(drag.order.length));
  });
}

function sectionSortTick() {
  const drag = pointer.sectionDrag;
  if (!drag?.active || drag.ending) return;
  const rect = drag.popup.getBoundingClientRect();
  const edge = Math.min(36, rect.height / 4);
  if (drag.hasMoved) {
    if (drag.y < rect.top + edge)
      drag.popup.scrollTop -= Math.max(2, Math.min(10, (rect.top + edge - drag.y) / 3));
    if (drag.y > rect.bottom - edge)
      drag.popup.scrollTop += Math.max(2, Math.min(10, (drag.y - rect.bottom + edge) / 3));
    updateSectionDraft(drag);
  }
  placeSectionGhost(drag);
  drag.frame = requestAnimationFrame(sectionSortTick);
}

function moveSectionPointer(event: PointerEvent) {
  const drag = pointer.sectionDrag;
  if (!drag || drag.ending || event.pointerId !== drag.pointerId) return;
  drag.x = event.clientX;
  drag.y = event.clientY;
  if (!drag.active) {
    if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 6) return;
    event.preventDefault();
    showSectionSorter(drag);
    return;
  }
  event.preventDefault();
  if (Math.hypot(drag.x - drag.originX, drag.y - drag.originY) >= 3) drag.hasMoved = true;
  updateSectionDraft(drag);
  placeSectionGhost(drag);
}

async function endSectionDrag(accept: boolean) {
  const drag = pointer.sectionDrag;
  if (!drag || drag.ending) return;
  if (!drag.active) {
    pointer.sectionDrag = null;
    return;
  }
  drag.ending = true;
  cancelAnimationFrame(drag.frame);
  await Promise.all([
    animate(
      drag.popup,
      [
        { opacity: 1, scale: '1' },
        { opacity: 0, scale: '.985' },
      ],
      150,
    ),
    animate(
      drag.ghost,
      [
        { opacity: 1, scale: '1' },
        { opacity: 0, scale: '.97' },
      ],
      150,
    ),
  ]);
  drag.popup.remove();
  drag.ghost.remove();
  drag.shield.remove();
  document.body.classList.remove('is-sorting-sections');
  pointer.sectionDrag = null;
  background().forEach((node) => {
    node.inert = false;
  });
  const changed = drag.order.some((id, index) => id !== state.data.sections[index]?.id);
  if (accept && changed) {
    const sectionMap = new Map(state.data.sections.map((section) => [section.id, section]));
    const section = sectionMap.get(drag.id)!;
    commit(
      () => {
        state.data.sections = drag.order.map((id) => sectionMap.get(id)!);
      },
      ui.value.board.sectionMoved(section.name),
      true,
      drag.id,
    );
  } else if (!accept) {
    window.scrollTo({ top: drag.scrollY, behavior: 'instant' });
    drag.handle?.focus({ preventScroll: true });
    speak(ui.value.board.sortCanceled);
  } else drag.handle?.focus({ preventScroll: true });
}

export { endSectionDrag, moveSectionPointer, showSectionSorter, startSectionDrag };
