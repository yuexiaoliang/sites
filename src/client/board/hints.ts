import { ui } from '../i18n.ts';
import { pointer } from '../drag/state.ts';
import { hideSearchHelp } from '../search/help.ts';
import { state } from '../state.ts';
import { $ } from '../ui/elements.ts';
import { speak } from '../ui/feedback.ts';

const hintAlphabet = 'asdfjklghqwertyuiopzxcvbnm';
const ctrlTapWindow = 400;
type Selection = [number | null, number | null, 'forward' | 'backward' | 'none'];
interface Hints {
  candidates: HTMLElement[];
  targets: Map<string, HTMLElement>;
  origin: HTMLElement;
  frame: number | null;
  prefix: string;
  selection: Selection | null;
}
let ctrlPressedAt: number | null = null,
  lastCtrlTap: number | null = null,
  linkHints: Hints | null = null;

function closeLinkHints() {
  ctrlPressedAt = lastCtrlTap = null;
  if (!linkHints) return;
  const { targets, origin, selection, frame } = linkHints;
  if (frame !== null) cancelAnimationFrame(frame);
  linkHints = null;
  for (const badge of targets.values()) delete badge.dataset.linkHint;
  const board = $('#main');
  board.classList.remove('is-hinting');
  if (document.activeElement !== board) return;
  if (origin === document.body || !origin.isConnected) board.blur();
  else {
    origin.focus({ preventScroll: true });
    if (selection && origin instanceof HTMLInputElement) origin.setSelectionRange(...selection);
  }
}

function paintLinkHints() {
  if (!linkHints) return;
  const { prefix, targets } = linkHints;
  for (const [label, badge] of targets) {
    const remaining = label.startsWith(prefix) ? label.slice(prefix.length) : '';
    if (!remaining) delete badge.dataset.linkHint;
    else if (badge.dataset.linkHint !== remaining) badge.dataset.linkHint = remaining;
  }
}

function hintIsVisible(badge: HTMLElement) {
  const { left, top, width, height } = badge.getBoundingClientRect();
  const x = left + width / 2,
    y = top + height / 2;
  if (!width || !height || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false;
  // The sticky tabs or mobile action bar can cover a corner inside the viewport.
  return badge.parentElement?.contains(document.elementFromPoint(x, y));
}

function refreshLinkHints() {
  if (!linkHints) return;
  const { candidates, targets } = linkHints;
  const visible = new Set(candidates.filter(hintIsVisible));
  if (visible.size === targets.size && [...targets.values()].every((badge) => visible.has(badge)))
    return;
  const labels = [...hintAlphabet];
  while (labels.length < visible.size) {
    const prefix = labels.shift()!;
    for (const letter of hintAlphabet) labels.push(prefix + letter);
  }
  // Keep labels on cards still in view, recycling free labels for cards that scroll in.
  const available = new Set(labels);
  for (const [label, badge] of targets) {
    if (visible.has(badge) && available.has(label)) {
      visible.delete(badge);
      available.delete(label);
    } else {
      targets.delete(label);
      delete badge.dataset.linkHint;
    }
  }
  const free = available.values();
  for (const badge of visible) targets.set(free.next().value!, badge);
  linkHints.prefix = '';
  paintLinkHints();
}

function scheduleLinkHintRefresh() {
  if (!linkHints || linkHints.frame !== null) return;
  linkHints.frame = requestAnimationFrame(() => {
    if (!linkHints) return;
    linkHints.frame = null;
    refreshLinkHints();
  });
}

function openLinkHints() {
  const origin = document.activeElement,
    board = $('#main');
  if (
    !state.ready ||
    state.selecting ||
    pointer.drag ||
    pointer.sectionDrag ||
    !$('#editor').hidden
  )
    return;
  if (!(origin instanceof HTMLElement)) return;
  if (origin !== $('#search') && origin.closest('input,textarea,select,[contenteditable]')) return;
  hideSearchHelp();
  const candidates = [
    ...board.querySelectorAll<HTMLElement>('a.card-link:not([href="#"]) + .link-hint'),
  ];
  if (!candidates.length) {
    speak(ui.value.search.noLinks);
    return;
  }
  const selection: Selection | null =
    origin instanceof HTMLInputElement
      ? [origin.selectionStart, origin.selectionEnd, origin.selectionDirection ?? 'none']
      : null;
  linkHints = { candidates, targets: new Map(), prefix: '', origin, selection, frame: null };
  board.classList.add('is-hinting');
  refreshLinkHints();
  // Take letter input outside the text field, including when a Chinese IME is enabled.
  board.focus({ preventScroll: true });
  speak(ui.value.search.typeHint);
}

function bindLinkHints() {
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing || event.keyCode === 229 || state.searchComposing) {
        closeLinkHints();
        return;
      }
      if (event.key === 'Control' && !event.altKey && !event.metaKey && !event.shiftKey) {
        if (!event.repeat) {
          if (ctrlPressedAt === null) ctrlPressedAt = event.timeStamp;
          else ctrlPressedAt = lastCtrlTap = null;
        }
        return;
      }
      ctrlPressedAt = lastCtrlTap = null;
      if (!linkHints || event.key === 'Shift') return;
      if (
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)
      )
        return;
      const letter = event.key.toLowerCase();
      if (
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        (!/^[a-z]$/.test(letter) && !['Escape', 'Backspace'].includes(event.key))
      ) {
        closeLinkHints();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (event.key === 'Escape') {
        closeLinkHints();
        return;
      }
      if (event.key === 'Backspace') {
        linkHints.prefix = linkHints.prefix.slice(0, -1);
        paintLinkHints();
        return;
      }
      const prefix = linkHints.prefix + letter;
      const target = linkHints.targets.get(prefix);
      if (target) {
        if (!hintIsVisible(target)) {
          refreshLinkHints();
          return;
        }
        const link = target.parentElement?.querySelector<HTMLAnchorElement>('a.card-link');
        closeLinkHints();
        link?.click();
      } else if ([...linkHints.targets.keys()].some((label) => label.startsWith(prefix))) {
        linkHints.prefix = prefix;
        paintLinkHints();
      }
    },
    true,
  );
  document.addEventListener(
    'keyup',
    (event) => {
      if (event.key !== 'Control') return;
      const now = event.timeStamp;
      const tap =
        ctrlPressedAt !== null &&
        now - ctrlPressedAt <= ctrlTapWindow &&
        !event.isComposing &&
        !state.searchComposing;
      ctrlPressedAt = null;
      if (!tap) {
        lastCtrlTap = null;
        return;
      }
      if (lastCtrlTap !== null && now - lastCtrlTap <= ctrlTapWindow) {
        lastCtrlTap = null;
        if (linkHints) closeLinkHints();
        else openLinkHints();
      } else lastCtrlTap = now;
    },
    true,
  );
  document.addEventListener('compositionstart', closeLinkHints, true);
  document.addEventListener('focusin', (event) => {
    if (event.target !== $('#main')) closeLinkHints();
  });
  document.addEventListener('click', closeLinkHints, true);
  window.addEventListener(
    'scroll',
    () => {
      scheduleLinkHintRefresh();
      hideSearchHelp();
    },
    { passive: true },
  );
}

export { bindLinkHints, closeLinkHints, scheduleLinkHintRefresh };
