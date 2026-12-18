import { ui } from '../i18n.ts';
import { nextTick } from 'vue';
import { pointer, type LinkDrag } from '../drag/state.ts';
import { closeLinkHints } from '../board/hints.ts';
import { moveLinks } from '../board/move.ts';
import { locate, state } from '../state.ts';
import { $, linkTitle, mobile } from '../ui/elements.ts';
import { speak } from '../ui/feedback.ts';
import { animate, reveal, setText } from '../ui/motion.ts';

const dropClasses = ['drop-over', 'drop-before', 'drop-after', 'drop-above', 'drop-below'];

function clearDrop() {
  document
    .querySelectorAll('.' + dropClasses.join(',.'))
    .forEach((node) => node.classList.remove(...dropClasses));
}

function updateDrop() {
  const drag = pointer.drag;
  if (!drag) return;
  drag.target = null;
  const target = document
    .elementFromPoint(drag.x, drag.y)
    ?.closest<HTMLElement>('[data-drop-section]');
  if (!target) {
    clearDrop();
    return;
  }
  const section = state.data.sections.find((s) => s.id === target.dataset.dropSection);
  if (!section) return;
  let before = null,
    dropClass = 'drop-over';
  if (target.dataset.linkId) {
    if (drag.ids.includes(target.dataset.linkId)) {
      clearDrop();
      return;
    }
    const rect = target.getBoundingClientRect();
    // Use the destination grid's actual layout, including when dragging across sections.
    const singleColumn = rect.width > target.parentElement!.clientWidth / 2;
    const after = singleColumn
      ? drag.y > rect.top + rect.height / 2
      : drag.x > rect.left + rect.width / 2;
    const index = section.links.findIndex((l) => l.id === target.dataset.linkId);
    before = after
      ? section.links.slice(index + 1).find((l) => !drag.ids.includes(l.id))?.id || null
      : target.dataset.linkId;
    if (singleColumn) dropClass = after ? 'drop-below' : 'drop-above';
    else dropClass = after ? 'drop-after' : 'drop-before';
  }
  if (!target.classList.contains(dropClass)) {
    clearDrop();
    target.classList.add(dropClass);
  }
  drag.target = { sectionId: section.id, before };
  setText($('#drag-label'), ui.value.board.dropIn(section.name, Boolean(before)), true);
}

function dragTick() {
  const drag = pointer.drag;
  if (!drag?.moved) return;
  if (!drag.hasMoved) {
    drag.frame = requestAnimationFrame(dragTick);
    return;
  }
  const rail = $('#tabs').getBoundingClientRect(),
    overRail = drag.y >= rail.top && drag.y <= rail.bottom;
  if (!overRail && drag.y < 65) window.scrollBy(0, -10);
  else if (!overRail && drag.y > innerHeight - (mobile() ? 145 : 65)) window.scrollBy(0, 10);
  if (overRail) {
    if (drag.x < rail.left + 30) $('#tabs').scrollLeft -= 8;
    if (drag.x > rail.right - 30) $('#tabs').scrollLeft += 8;
  }
  updateDrop();
  drag.frame = requestAnimationFrame(dragTick);
}

function startLinkDrag(event: PointerEvent, handle: HTMLButtonElement) {
  if (event.button !== 0 || pointer.drag || pointer.sectionDrag || state.dialog || !state.ready)
    return;
  closeLinkHints();
  if (event.pointerType !== 'touch') event.preventDefault();
  pointer.drag = {
    ids: [handle.dataset.grip!],
    frame: 0,
    ghost: document.createElement('div'),
    pointerId: event.pointerId,
    touch: event.pointerType === 'touch',
    startX: event.clientX,
    startY: event.clientY,
    x: event.clientX,
    y: event.clientY,
    moved: false,
    hasMoved: false,
    target: null,
  };
}

function placeLinkGhost(drag: LinkDrag) {
  drag.ghost.style.left = `${Math.max(0, Math.min(innerWidth - 210, drag.x + 14))}px`;
  drag.ghost.style.top = `${Math.min(innerHeight - 65, drag.y + 12)}px`;
}

function showLinkDrag(drag: LinkDrag) {
  drag.moved = true;
  document.body.classList.add('is-dragging');

  drag.ghost.className = 'drag-ghost';
  drag.ghost.setAttribute('aria-hidden', 'true');
  const { section, link } = locate(drag.ids[0])!;
  const label = document.createElement('strong');
  label.textContent =
    drag.ids.length > 1 ? ui.value.common.linkCount(drag.ids.length) : linkTitle(section, link);
  for (const node of document.querySelectorAll<HTMLElement>('#main .link-card')) {
    if (!drag.ids.includes(node.dataset.linkId!)) continue;
    node.classList.add('drag-source');
    const avatar = node.querySelector('.avatar');
    if (avatar) drag.ghost.append(avatar.cloneNode(true));
  }
  drag.ghost.append(label);
  document.body.append(drag.ghost);
  $('#drag-label').hidden = false;
  $('#drag-label').textContent = ui.value.board.dragToSection;
  reveal([$('#drag-label')], { distance: 5 });
  animate(
    drag.ghost,
    [
      { opacity: 0, scale: '.95' },
      { opacity: 1, scale: '1' },
    ],
    140,
  );
  placeLinkGhost(drag);
  drag.frame = requestAnimationFrame(dragTick);
}

function dragMove(event: PointerEvent) {
  const drag = pointer.drag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  drag.x = event.clientX;
  drag.y = event.clientY;
  if (!drag.moved && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 6) return;
  event.preventDefault();
  if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) >= 6) drag.hasMoved = true;
  if (!drag.moved) showLinkDrag(drag);
  placeLinkGhost(drag);
  updateDrop();
}

async function endDrag(commitDrop: boolean) {
  const drag = pointer.drag;
  if (!drag) return;
  cancelAnimationFrame(drag.frame);
  pointer.drag = null;
  clearDrop();
  document.body.classList.remove('is-dragging');
  $('#drag-label').hidden = true;
  document.querySelectorAll('.drag-source').forEach((node) => node.classList.remove('drag-source'));
  if (commitDrop && drag.hasMoved && drag.target)
    moveLinks(drag.ids, drag.target.sectionId, drag.target.before);
  else if (drag.hasMoved) speak(ui.value.board.moveCanceled);
  await nextTick();
  const card = [...document.querySelectorAll<HTMLElement>('#main .link-card')].find(
    (node) => node.dataset.linkId === drag.ids[0],
  );
  if (drag.moved) {
    const from = drag.ghost.getBoundingClientRect(),
      to = card?.getBoundingClientRect();
    const nearby =
      to && to.top >= 0 && to.bottom < innerHeight && Math.abs(to.top - from.top) < innerHeight / 2;
    await animate(
      drag.ghost,
      [
        { opacity: 1, transform: 'none' },
        {
          opacity: 0,
          transform: nearby
            ? `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(.96)`
            : 'scale(.94)',
        },
      ],
      200,
    );
    drag.ghost.remove();
  }
  card?.querySelector<HTMLElement>('[data-grip]')?.focus({ preventScroll: true });
}

export { dragMove, endDrag, showLinkDrag, startLinkDrag };
