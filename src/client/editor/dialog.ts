import { nextTick } from 'vue';
import { closeLinkHints } from '../board/hints.ts';
import { hideSearchHelp } from '../search/help.ts';
import { type Dialog, state } from '../state.ts';
import { $, background, mobile, uid } from '../ui/elements.ts';
import { ui } from '../i18n.ts';
import { animate, cancelMotion, reveal } from '../ui/motion.ts';

const authViews = ['login', 'setup', 'password'];
let dialogVersion = 0,
  returnFocus: HTMLElement | null = null;

export function addLink(sectionId?: string) {
  return openDialog({
    type: 'link',
    sectionId:
      sectionId ??
      (state.active === 'all'
        ? state.data.sections.find((s) => s.layout !== 'articles')?.id
        : state.active),
  });
}

export function addArticle() {
  const articles = state.data.sections.filter((section) => section.layout === 'articles');
  const target = articles.find((section) => section.id === state.active) ?? articles[0];
  if (target) return addLink(target.id);
  return openDialog({
    type: 'link',
    draftSection: {
      id: uid(),
      name: ui.value.board.articles,
      layout: 'articles',
      private: true,
      links: [],
    },
  });
}

async function openDialog(dialog: Dialog) {
  if (!state.ready) return;
  if (state.conflict && !authViews.includes(dialog.type)) {
    $('#status').scrollIntoView({ block: 'center' });
    return;
  }
  if (!state.admin && !['login', 'setup'].includes(dialog.type)) return;
  closeLinkHints();
  hideSearchHelp();
  const wasOpen = !$('#editor').hidden;
  const previousHeight = wasOpen ? $('#editor-panel').getBoundingClientRect().height : 0;
  if (wasOpen) cancelMotion($('#editor-panel'), 'motion');
  const version = ++dialogVersion;
  if (!wasOpen)
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (dialog.type === 'link' && !dialog.draftSection && !state.data.sections.length)
    dialog = { type: 'section' };
  if (dialog.type === 'move') {
    const ids = new Set(dialog.ids);
    dialog.ids = state.data.sections
      .flatMap((s) => s.links)
      .filter((l) => ids.has(l.id))
      .map((l) => l.id);
    if (!dialog.ids.length) return;
  }
  state.dialog = dialog;
  const vertical = mobile() || authViews.includes(dialog.type);
  await nextTick();
  if (version !== dialogVersion) return;
  $('#editor-fields').scrollTop = 0;
  document.body.classList.add('editor-open');
  $('#editor-panel').inert = false;
  background().forEach((node) => {
    node.inert = true;
  });
  if (!wasOpen) {
    animate($('.editor__scrim'), [{ opacity: 0 }, { opacity: 1 }], 180);
    animate(
      $('#editor-panel'),
      [
        { opacity: 0.5, transform: vertical ? 'translateY(20px)' : 'translateX(35px)' },
        { opacity: 1, transform: 'none' },
      ],
      280,
    );
  } else {
    reveal([$('#editor-title'), $('#editor-description')], { distance: 3, stagger: 12 });
    const height = $('#editor-panel').getBoundingClientRect().height;
    if (mobile() && Math.abs(height - previousHeight) > 2)
      animate(
        $('#editor-panel'),
        [{ height: `${previousHeight}px` }, { height: `${height}px` }],
        240,
      );
  }
  reveal(
    document.querySelectorAll(
      '#editor-fields .field, #editor-fields .sheet-action, #editor-fields .destination, #editor-fields .section-order, #editor-fields .engine-row',
    ),
    { delay: wasOpen ? 0 : 35 },
  );
  if (!$('#editor-footer').hidden)
    reveal([$('#editor-footer')], { distance: 3, delay: wasOpen ? 0 : 70 });
  requestAnimationFrame(() => {
    if (version !== dialogVersion) return;
    const input =
      !mobile() || !('id' in dialog && dialog.id)
        ? document.querySelector<HTMLElement>(
            '#editor-fields input:not([type="hidden"]), #editor-fields textarea',
          )
        : null;
    (input || $('#editor-panel')).focus({ preventScroll: true });
  });
}

async function closeDialog() {
  if (!state.dialog || $('#editor-panel').inert) return;
  const version = ++dialogVersion;
  const auth = authViews.includes(state.dialog.type);
  if (auth) $<HTMLFormElement>('#editor-form').reset();
  $('#editor-panel').inert = true;
  $('#editor-panel')
    .getAnimations()
    .forEach((animation) => animation.cancel());
  await Promise.all([
    animate(
      $('#editor-panel'),
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: mobile() || auth ? 'translateY(22px)' : 'translateX(22px)' },
      ],
      180,
    ),
    animate($('.editor__scrim'), [{ opacity: 1 }, { opacity: 0 }], 180),
  ]);
  if (version !== dialogVersion) return;
  state.dialog = null;
  await nextTick();
  document.body.classList.remove('editor-open');
  background().forEach((node) => {
    node.inert = false;
  });
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}

export { openDialog, closeDialog };
