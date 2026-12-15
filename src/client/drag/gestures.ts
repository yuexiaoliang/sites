import { pointer } from '../drag/state.ts';
import { closeLinkHints } from '../board/hints.ts';
import { dragMove, endDrag, showLinkDrag, startLinkDrag } from './links.ts';
import {
  endSectionDrag,
  moveSectionPointer,
  showSectionSorter,
  startSectionDrag,
} from './sections.ts';
import { state } from '../state.ts';
import { onScreen } from '../ui/motion.ts';

// A moving finger belongs to page scrolling until a stationary hold confirms dragging.
interface PendingTouch {
  event: PointerEvent;
  handle: HTMLButtonElement;
  x: number;
  y: number;
  timer: number;
}
let pendingTouchDrag: PendingTouch | null = null,
  suppressTouchDragClick = false;

function cancelPendingTouchDrag() {
  if (!pendingTouchDrag) return;
  clearTimeout(pendingTouchDrag.timer);
  pendingTouchDrag.handle.classList.remove('is-drag-pending');
  pendingTouchDrag = null;
}

function waitForTouchDrag(
  event: PointerEvent,
  handle: HTMLButtonElement,
  kind: 'section' | 'link',
) {
  if (!state.ready || pointer.drag || pointer.sectionDrag || state.dialog || handle.disabled)
    return;
  const pending = { timer: 0, event, handle, x: event.clientX, y: event.clientY };
  pendingTouchDrag = pending;
  handle.classList.add('is-drag-pending');
  pending.timer = window.setTimeout(() => {
    if (pendingTouchDrag !== pending) return;
    cancelPendingTouchDrag();
    if (!handle.isConnected || document.hidden || !onScreen(handle)) return;
    if (kind === 'section') {
      startSectionDrag(event, handle);
      if (!pointer.sectionDrag) return;
      pointer.sectionDrag.x = pending.x;
      pointer.sectionDrag.y = pending.y;
      showSectionSorter(pointer.sectionDrag);
    } else {
      startLinkDrag(event, handle);
      if (!pointer.drag) return;
      pointer.drag.x = pending.x;
      pointer.drag.y = pending.y;
      showLinkDrag(pointer.drag);
    }
    suppressTouchDragClick = true;
  }, 450);
}

function bindDragEvents() {
  document.addEventListener('pointerdown', (event) => {
    cancelPendingTouchDrag();
    if (!(event.target instanceof Element) || !state.admin || state.conflict) return;
    if (event.pointerType === 'touch' && !event.isPrimary) {
      endDrag(false);
      endSectionDrag(false);
      return;
    }
    suppressTouchDragClick = false;
    const sectionHandle =
      event.target.closest<HTMLButtonElement>('[data-section-grip]') ||
      (event.pointerType === 'mouse'
        ? event.target
            .closest<HTMLButtonElement>('.group__title')
            ?.querySelector<HTMLButtonElement>('[data-section-grip]')
        : null);
    if (sectionHandle) {
      if (event.pointerType === 'touch') waitForTouchDrag(event, sectionHandle, 'section');
      else startSectionDrag(event, sectionHandle);
      return;
    }
    const handle = event.target.closest<HTMLButtonElement>('[data-grip]');
    if (!handle || event.button !== 0) return;
    if (event.pointerType === 'touch') waitForTouchDrag(event, handle, 'link');
    else startLinkDrag(event, handle);
  });
  window.addEventListener(
    'pointermove',
    (event) => {
      const pending = pendingTouchDrag;
      if (!pending || event.pointerId !== pending.event.pointerId) return;
      if (
        Math.hypot(event.clientX - pending.event.clientX, event.clientY - pending.event.clientY) >
        10
      ) {
        cancelPendingTouchDrag();
        return;
      }
      pending.x = event.clientX;
      pending.y = event.clientY;
    },
    { passive: true },
  );
  window.addEventListener(
    'touchmove',
    (event) => {
      if (
        ((pointer.drag?.touch && pointer.drag.moved) ||
          (pointer.sectionDrag?.touch &&
            pointer.sectionDrag.active &&
            !pointer.sectionDrag.ending)) &&
        event.cancelable
      )
        event.preventDefault();
    },
    { capture: true, passive: false },
  );
  document.addEventListener(
    'click',
    (event) => {
      if (!suppressTouchDragClick || !event.detail) return;
      suppressTouchDragClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
  document.addEventListener('contextmenu', (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest<HTMLButtonElement>('[data-grip],[data-section-grip]') &&
      (event.pointerType === 'touch' ||
        pendingTouchDrag ||
        pointer.drag?.touch ||
        pointer.sectionDrag?.touch)
    )
      event.preventDefault();
  });
  window.addEventListener('scroll', () => cancelPendingTouchDrag(), {
    capture: true,
    passive: true,
  });
  window.addEventListener('pointermove', dragMove, { passive: false });
  window.addEventListener('pointermove', moveSectionPointer, { passive: false });
  window.addEventListener('pointerup', (event) => {
    if (pendingTouchDrag?.event.pointerId === event.pointerId) cancelPendingTouchDrag();
    if (pointer.drag?.pointerId === event.pointerId) endDrag(true);
    if (pointer.sectionDrag?.pointerId === event.pointerId) endSectionDrag(true);
  });
  window.addEventListener('pointercancel', (event) => {
    if (pendingTouchDrag?.event.pointerId === event.pointerId) cancelPendingTouchDrag();
    if (pointer.drag?.pointerId === event.pointerId) endDrag(false);
    if (pointer.sectionDrag?.pointerId === event.pointerId) endSectionDrag(false);
  });
  window.addEventListener('blur', () => {
    closeLinkHints();
    cancelPendingTouchDrag();
    endDrag(false);
    endSectionDrag(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      closeLinkHints();
      cancelPendingTouchDrag();
      endDrag(false);
      endSectionDrag(false);
    }
  });
  document.addEventListener('dragstart', (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest<HTMLButtonElement>('.link-card,.group__title')
    )
      event.preventDefault();
  });
  window.addEventListener('resize', () => {
    cancelPendingTouchDrag();
    endSectionDrag(false);
  });
}

export { bindDragEvents, cancelPendingTouchDrag };
