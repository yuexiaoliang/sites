import { nextTick } from 'vue';
import { closeLinkHints } from './hints.ts';
import { state } from '../state.ts';
import { $ } from '../ui/elements.ts';
import { animate, reducedMotion } from '../ui/motion.ts';

// Motion stays local: preserve the visible neighbor, then animate only nearby cards.
function layoutSnapshot({ anchorCards = true } = {}) {
  const cards = new Map<string, { rect: DOMRect; clone: HTMLElement }>(),
    anchors: { id: string; section: string; top: number }[] = [];
  for (const node of document.querySelectorAll<HTMLElement>('#main .link-card')) {
    const rect = node.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top >= innerHeight) continue;
    cards.set(node.dataset.linkId!, { rect, clone: node.cloneNode(true) as HTMLElement });
    if (anchorCards && anchors.length < 6 && rect.top >= 60 && rect.top < innerHeight - 60) {
      anchors.push({ id: node.dataset.linkId!, section: node.dataset.dropSection!, top: rect.top });
    }
  }
  return { cards, anchors, scrollY: window.scrollY };
}

type Layout = ReturnType<typeof layoutSnapshot>;
function animateLayout(before: Layout) {
  if (!before || reducedMotion.matches) return;
  const cards = new Map(
    [...document.querySelectorAll<HTMLElement>('#main .link-card')].map((node) => [
      node.dataset.linkId!,
      node,
    ]),
  );
  let entering = 0;
  for (const [id, node] of cards) {
    const after = node.getBoundingClientRect();
    if (after.bottom < 0 || after.top > innerHeight) continue;
    const old = before.cards.get(id)?.rect;
    if (!old) {
      animate(
        node,
        [
          { opacity: 0, transform: 'translateY(6px) scale(.99)' },
          { opacity: 1, transform: 'none' },
        ],
        230,
        { delay: Math.min(entering++ * 18, 72) },
      );
      continue;
    }
    const dx = old.left - after.left,
      dy = old.top - after.top;
    if (Math.hypot(dx, dy) < 1) continue;
    if (Math.abs(dy) > innerHeight / 2) animate(node, [{ opacity: 0.3 }, { opacity: 1 }], 200);
    else animate(node, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], 280);
  }
  for (const [id, old] of before.cards) {
    if (cards.has(id)) continue;
    const ghost = old.clone;
    ghost.classList.add('leaving-card');
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, {
      left: `${old.rect.left}px`,
      top: `${old.rect.top}px`,
      width: `${old.rect.width}px`,
      height: `${old.rect.height}px`,
    });
    document.body.append(ghost);
    animate(
      ghost,
      [
        { opacity: 0.7, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(.96)' },
      ],
      150,
    ).then(() => ghost.remove());
  }
}

function followSection(id: string) {
  const group = [...document.querySelectorAll<HTMLElement>('#main .group')].find(
    (node) => node.dataset.sectionId === id,
  );
  if (!group) return;
  group.querySelector<HTMLElement>('[data-section-grip]')?.focus({ preventScroll: true });
  const distance = Math.abs(group.getBoundingClientRect().top - 76);
  group.scrollIntoView({
    block: 'start',
    behavior: reducedMotion.matches || distance > innerHeight * 0.9 ? 'instant' : 'smooth',
  });
  animate(
    group.firstElementChild,
    [
      { backgroundColor: '#e4eaff', boxShadow: '0 0 0 5px #e4eaff' },
      { backgroundColor: 'transparent', boxShadow: '0 0 0 0px transparent' },
    ],
    850,
  );
}

async function restoreLayout(before: Layout) {
  closeLinkHints();
  document
    .querySelectorAll<HTMLElement>('#main .link-card')
    .forEach((node) => node.getAnimations().forEach((animation) => animation.cancel()));
  await nextTick();
  const { scrollY } = before;
  const offsets = new Map<number, number>();
  for (const anchor of before.anchors) {
    const node = [...document.querySelectorAll<HTMLElement>('#main .link-card')].find(
      (n) => n.dataset.linkId === anchor.id && n.dataset.dropSection === anchor.section,
    );
    if (node) {
      const offset = Math.round(node.getBoundingClientRect().top - anchor.top);
      offsets.set(offset, (offsets.get(offset) || 0) + 1);
    }
  }
  // Keep the majority of visible cards steady rather than anchoring a card
  // that is itself exchanging places during a reorder.
  const offset =
    [...offsets].sort((a, b) => b[1] - a[1] || Math.abs(a[0]) - Math.abs(b[0]))[0]?.[0] || 0;
  window.scrollTo({ top: scrollY + offset, behavior: 'instant' });
  animateLayout(before);
}

function filterSection(sectionId: string) {
  if (sectionId === state.active) return revealActiveTab();
  const before = layoutSnapshot();
  state.active = sectionId;
  return restoreLayout(before);
}

function revealActiveTab() {
  const active = $('#tabs .is-active'),
    tab = active.getBoundingClientRect(),
    bar = $('#tabs').getBoundingClientRect();
  if (tab.left < bar.left || tab.right > bar.right)
    $('#tabs').scrollBy({
      left: tab.left + tab.width / 2 - bar.left - bar.width / 2,
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
}

export { layoutSnapshot, restoreLayout, followSection, filterSection, revealActiveTab };
