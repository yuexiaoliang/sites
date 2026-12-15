import { ui } from '../i18n.ts';
import { layoutSnapshot, restoreLayout } from '../board/layout.ts';
import { openDialog } from '../editor/dialog.ts';
import { hideSearchHelp, searchHelpOpen } from './help.ts';
import {
  chooseEngine,
  currentEngine,
  engines,
  searchInput,
  state,
  visibleSections,
} from '../state.ts';
import { $, safeHref } from '../ui/elements.ts';
import { notify, speak } from '../ui/feedback.ts';
import { animate } from '../ui/motion.ts';
import { buildUrl } from '../../shared/search.ts';

function setSearchQuery(value: string, filtering = value.startsWith('/')) {
  hideSearchHelp();
  // Keep the search field in place when results move back to their original sections.
  const before = state.filtering || filtering ? layoutSnapshot({ anchorCards: false }) : null;
  state.query = value;
  state.filtering = filtering;
  if ($<HTMLInputElement>('#search').value !== value) $<HTMLInputElement>('#search').value = value;
  // Web search never renders the collection, keeping cards and selection untouched.
  if (before) restoreLayout(before);
}

function setSearchTarget(target: string | null, direction = 0) {
  hideSearchHelp();
  if (target === '__manage__') {
    $<HTMLSelectElement>('#search-engine').value = currentEngine().id;
    openDialog({ type: 'engines' });
    return;
  }
  const filtering = target === null;
  if (!filtering && !engines().some((entry) => entry.id === target)) return;
  if (filtering === state.filtering && (filtering || currentEngine().id === target)) return;
  if (!filtering && currentEngine().id !== target) {
    chooseEngine(target);
  }
  if (filtering !== state.filtering) {
    const input = $<HTMLInputElement>('#search');
    const { selectionStart, selectionEnd, selectionDirection } = input;
    const offset = filtering ? 1 : -1;
    setSearchQuery(filtering ? '/' + input.value : input.value.slice(1), filtering);
    input.setSelectionRange(
      Math.max(0, (selectionStart ?? 0) + offset),
      Math.max(0, (selectionEnd ?? 0) + offset),
      selectionDirection ?? undefined,
    );
  }
  if (!filtering) {
    for (const node of [$('#search-provider-icon'), $('#search-provider-name')]) {
      animate(
        node,
        [
          { opacity: 0.5, translate: `0 ${direction * 4}px` },
          { opacity: 1, translate: '0 0' },
        ],
        170,
        { channel: 'engine' },
      );
    }
  }
  speak(ui.value.search.switched(filtering ? ui.value.search.filter : currentEngine().name));
}

function cycleSearchTarget(direction: number, { includeFilter = false } = {}) {
  if (!state.ready || state.dialog) return false;
  const targets: (string | null)[] = engines().map((entry) => entry.id);
  if (includeFilter) targets.unshift(null);
  const index = targets.indexOf(state.filtering ? null : currentEngine().id);
  if (index < 0 || targets.length < 2) return false;
  setSearchTarget(targets[(index + direction + targets.length) % targets.length], direction);
  return true;
}

function submitSearch() {
  const { filtering, query } = searchInput();
  if (!query || state.searchComposing) return;
  if (!filtering) {
    try {
      window.open(buildUrl(currentEngine(), query), '_blank', 'noopener,noreferrer');
    } catch {
      notify(ui.value.search.badTemplate);
      return;
    }
  } else {
    const link = visibleSections.value.flatMap((section) => section.links)[0];
    if (!link) {
      speak(ui.value.search.noMatch);
      return;
    }
    window.open(safeHref(link.url), '_blank', 'noopener,noreferrer');
  }
  $<HTMLInputElement>('#search').blur();
}

function searchKeydown(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229 || state.searchComposing) return;
  if (event.key === 'Escape' && searchHelpOpen) {
    event.preventDefault();
    hideSearchHelp();
    return;
  }
  hideSearchHelp();
  if (
    ['ArrowUp', 'ArrowDown'].includes(event.key) &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  ) {
    if (cycleSearchTarget(event.key === 'ArrowDown' ? 1 : -1, { includeFilter: true }))
      event.preventDefault();
    return;
  }
  if (event.key === 'Escape' && state.query) {
    event.preventDefault();
    setSearchQuery('');
  }
  if (event.key !== 'Enter') return;
  event.preventDefault();
  submitSearch();
}
export { cycleSearchTarget, setSearchQuery, setSearchTarget, searchKeydown, submitSearch };
