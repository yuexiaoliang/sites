import { pointer } from '../drag/state.ts';
import { state } from '../state.ts';
import { $ } from '../ui/elements.ts';
import { animate, onScreen } from '../ui/motion.ts';

// Guidance floats over the page and only introduces itself once per browser.
let searchHelpSeen = false,
  searchHelpOpen = false,
  searchHelpVersion = 0,
  searchHelpTimer: number | undefined,
  searchHelpHoverTimer: number | undefined;
try {
  searchHelpSeen = localStorage.getItem('nav-search-help-seen') === '1';
} catch {
  /* Remember for this page when storage is unavailable. */
}

function showSearchHelp(source: 'intro' | 'hover' | 'touch') {
  clearTimeout(searchHelpTimer);
  clearTimeout(searchHelpHoverTimer);
  if (
    $('#main').classList.contains('is-hinting') ||
    state.dialog ||
    pointer.drag ||
    pointer.sectionDrag ||
    !onScreen($('#search'))
  )
    return;
  const node = $('#search-shortcuts'),
    fresh = node.hidden;
  const opacity = fresh ? 0 : getComputedStyle(node).opacity;
  searchHelpVersion += 1;
  searchHelpOpen = true;
  searchHelpSeen = true;
  node.hidden = false;
  node.dataset.open = 'true';
  try {
    localStorage.setItem('nav-search-help-seen', '1');
  } catch {
    /* Guidance still works without storage. */
  }
  animate(
    node,
    [
      { opacity, translate: '0 -3px' },
      { opacity: 1, translate: '0 0' },
    ],
    180,
    { channel: 'help' },
  );
  if (source === 'intro') searchHelpTimer = window.setTimeout(hideSearchHelp, 5000);
}

function hideSearchHelp() {
  clearTimeout(searchHelpTimer);
  clearTimeout(searchHelpHoverTimer);
  if (!searchHelpOpen) return;
  const node = $('#search-shortcuts'),
    version = ++searchHelpVersion;
  searchHelpOpen = false;
  node.dataset.open = 'false';
  animate(
    node,
    [
      { opacity: getComputedStyle(node).opacity, translate: '0 0' },
      { opacity: 0, translate: '0 -3px' },
    ],
    120,
    { channel: 'help' },
  ).then(() => {
    if (version === searchHelpVersion) node.hidden = true;
  });
}

function bindSearchHelp() {
  $('#search').addEventListener('focus', () => {
    if (!searchHelpSeen) showSearchHelp('intro');
  });
  $('#search-area').addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || !matchMedia('(hover: hover)').matches) return;
    clearTimeout(searchHelpHoverTimer);
    searchHelpHoverTimer = window.setTimeout(() => showSearchHelp('hover'), 650);
  });
  $('#search-area').addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') hideSearchHelp();
  });
  $('#search-area').addEventListener('focusout', (event) => {
    if (
      !$('#search-area').contains(event.relatedTarget instanceof Node ? event.relatedTarget : null)
    )
      hideSearchHelp();
  });
  document.addEventListener('pointerdown', hideSearchHelp, true);
}

export { bindSearchHelp, hideSearchHelp, searchHelpOpen, showSearchHelp };
