import type { SessionAction } from '../shared/api.ts';
import { reactive, ref, computed } from 'vue';
import type { Collection, Section } from '../shared/collection.ts';
import { normalizeEngines, parseInput } from '../shared/search.ts';

export type AccountView = Exclude<SessionAction, 'logout'>;
export type EditView =
  | { type: 'link'; id?: string; sectionId?: string; draftSection?: Section }
  | { type: 'section'; id?: string }
  | { type: 'engine'; id?: string };
export type Dialog =
  | EditView
  | { type: AccountView }
  | { type: 'move'; ids: string[] }
  | { type: 'engines' }
  | { type: 'actions'; id: string };

// The collection is the only part sent to the server. Selection, filtering and
// undo history belong to this tab and never enter the saved document.
const state = reactive({
  data: { sections: [], searchEngines: normalizeEngines() } as Collection,
  ready: false,
  query: '',
  filtering: false,
  active: 'all',
  searchComposing: false,
  admin: false,
  needsSetup: false,
  version: null as string | null,
  conflict: false,
  selecting: false,
  selected: new Set<string>(),
  history: [] as Collection[],
  dialog: null as Dialog | null,
  revision: 0,
  persisted: 0,
  saving: null as Promise<void> | null,
});
const engine = ref('google');
try {
  engine.value = localStorage.getItem('nav-engine') || engine.value;
} catch {
  /* Storage can be unavailable in private contexts. */
}
const engines = () => state.data.searchEngines;
const currentEngine = () => engines().find((entry) => entry.id === engine.value) || engines()[0];

function chooseEngine(id: string) {
  engine.value = id;
  try {
    localStorage.setItem('nav-engine', id);
  } catch {
    /* Browser storage is optional. */
  }
}

function locate(id: string) {
  for (const section of state.data.sections) {
    const link = section.links.find((item) => item.id === id);
    if (link) return { section, link };
  }
  return null;
}
const total = () => state.data.sections.reduce((count, s) => count + s.links.length, 0);
const searchInput = () => parseInput(state.query, state.filtering);
const collectionQuery = () => (state.filtering ? searchInput().query.toLowerCase() : '');

const visibleSections = computed(() => {
  const query = collectionQuery();
  return state.data.sections
    .filter((s) => query || state.active === 'all' || s.id === state.active)
    .map((s) => ({
      ...s,
      links: s.links.filter(
        (l) =>
          !query ||
          [l.name, l.url, l.desc].some((v) =>
            String(v || '')
              .toLowerCase()
              .includes(query),
          ),
      ),
    }))
    .filter((s) => !query || s.links.length);
});

export {
  chooseEngine,
  collectionQuery,
  currentEngine,
  engines,
  locate,
  searchInput,
  state,
  total,
  visibleSections,
};
