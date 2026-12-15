import { createApp } from 'vue';
import App from './App.vue';
import { animate } from './ui/motion.ts';
import './styles/base.css';
import './styles/access.css';
import './styles/search.css';
import './styles/board.css';
import './styles/editor.css';
import './styles/drag.css';
import './styles/responsive.css';
import { bindLinkHints, scheduleLinkHintRefresh } from './board/hints.ts';
import { loadData } from './collection.ts';
import { bindDragEvents } from './drag/gestures.ts';
import { bindKeyboard } from './keyboard.ts';
import { bindSession } from './session.ts';

function syncViewport() {
  document.documentElement.style.setProperty(
    '--viewport-height',
    `${window.visualViewport?.height || innerHeight}px`,
  );
  document.documentElement.style.setProperty(
    '--viewport-top',
    `${window.visualViewport?.offsetTop || 0}px`,
  );
  scheduleLinkHintRefresh();
}
createApp(App).mount('#app');
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const control = event.target.closest('button:not(:disabled), a.card-link');
  if (!control || control.matches('.editor__scrim, .drag-handle, .section-handle')) return;
  animate(control, [{ scale: '.97' }, { scale: '1.015', offset: 0.65 }, { scale: '1' }], 220, {
    channel: 'press',
  });
});
window.visualViewport?.addEventListener('resize', syncViewport);
window.visualViewport?.addEventListener('scroll', syncViewport);
window.addEventListener('resize', syncViewport);
bindLinkHints();
bindDragEvents();
bindKeyboard();
bindSession();
syncViewport();
loadData();
