import { cycleSearchTarget } from './events.ts';
import { hideSearchHelp, showSearchHelp } from './help.ts';
import { state } from '../state.ts';
import { $ } from '../ui/elements.ts';

function bindEngineGestures() {
  // Horizontal swipes belong to the engine control; vertical gestures stay native.
  let engineSwipe: {
      id: number;
      x: number;
      y: number;
      dx: number;
      locked: boolean;
      longPressed?: boolean;
    } | null = null,
    suppressEngineClick = false,
    engineHelpTimer: number | undefined;
  const searchScope = $('#search-scope');
  function showEngineHelp() {
    clearTimeout(engineHelpTimer);
    if (engineSwipe) engineSwipe.longPressed = true;
    suppressEngineClick = true;
    showSearchHelp('touch');
  }
  searchScope.addEventListener('pointerdown', (event) => {
    clearTimeout(engineHelpTimer);
    suppressEngineClick = false;
    if (!event.isPrimary) {
      engineSwipe = null;
      return;
    }
    if (!['touch', 'pen'].includes(event.pointerType) || event.button !== 0 || state.dialog) return;
    engineSwipe = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, locked: false };
    const swipe = engineSwipe;
    engineHelpTimer = window.setTimeout(() => {
      if (engineSwipe !== swipe) return;
      showEngineHelp();
    }, 600);
  });
  window.addEventListener(
    'pointermove',
    (event) => {
      const swipe = engineSwipe;
      if (!swipe || event.pointerId !== swipe.id) return;
      const dx = event.clientX - swipe.x,
        dy = event.clientY - swipe.y;
      if (Math.hypot(dx, dy) > 8) clearTimeout(engineHelpTimer);
      if (swipe.longPressed) {
        event.preventDefault();
        return;
      }
      if (!swipe.locked && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        engineSwipe = null;
        return;
      }
      if (
        !state.filtering &&
        !swipe.locked &&
        Math.abs(dx) > 12 &&
        Math.abs(dx) > Math.abs(dy) * 1.4
      ) {
        swipe.locked = true;
        searchScope.setPointerCapture(event.pointerId);
      }
      swipe.dx = dx;
      if (swipe.locked) event.preventDefault();
    },
    { passive: false },
  );
  searchScope.addEventListener(
    'touchmove',
    (event) => {
      if ((engineSwipe?.locked || engineSwipe?.longPressed) && event.cancelable)
        event.preventDefault();
    },
    { passive: false },
  );
  searchScope.addEventListener(
    'touchend',
    (event) => {
      if (suppressEngineClick && event.cancelable) event.preventDefault();
    },
    { passive: false },
  );
  window.addEventListener('pointerup', (event) => {
    const swipe = engineSwipe;
    if (!swipe || event.pointerId !== swipe.id) return;
    clearTimeout(engineHelpTimer);
    engineSwipe = null;
    if (swipe.longPressed) {
      event.preventDefault();
      return;
    }
    if (!swipe.locked) return;
    suppressEngineClick = true;
    event.preventDefault();
    if (Math.abs(swipe.dx) >= 32) cycleSearchTarget(swipe.dx < 0 ? 1 : -1);
  });
  window.addEventListener('pointercancel', (event) => {
    if (engineSwipe?.id !== event.pointerId) return;
    const recognised = engineSwipe.longPressed;
    clearTimeout(engineHelpTimer);
    engineSwipe = null;
    if (!recognised) hideSearchHelp();
  });
  window.addEventListener('blur', () => {
    clearTimeout(engineHelpTimer);
    engineSwipe = null;
    hideSearchHelp();
  });
  searchScope.addEventListener('contextmenu', (event) => {
    // Android may recognise the long press before our timer, or after pointercancel.
    const touch = ['touch', 'pen'].includes(event.pointerType) || engineSwipe;
    if (!touch || engineSwipe?.locked || state.dialog) return;
    event.preventDefault();
    showEngineHelp();
  });
  searchScope.addEventListener(
    'mousedown',
    (event) => {
      if (suppressEngineClick) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );
  searchScope.addEventListener(
    'click',
    (event) => {
      if (!suppressEngineClick) return;
      suppressEngineClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}

export { bindEngineGestures };
