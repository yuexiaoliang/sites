import { postCredentials } from './api.ts';
import { state, type AccountView } from './state.ts';

const sessions =
  typeof BroadcastChannel === 'function' ? new BroadcastChannel('sites-access') : null;
let expiryTimer: number | undefined;

function resetView() {
  // Never keep the old board, dialogs or undo history in a signed-out tab.
  state.persisted = state.revision;
  document.body.hidden = true;
  location.reload();
}

function bindSession() {
  if (sessions) sessions.onmessage = () => resetView();
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) resetView();
  });
  window.addEventListener('beforeunload', (event) => {
    if (state.persisted < state.revision) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
}

function scheduleExpiry(expiresAt: number | undefined, serverTime: number) {
  clearTimeout(expiryTimer);
  if (expiresAt) expiryTimer = window.setTimeout(resetView, Math.max(1000, expiresAt - serverTime));
}

async function updateAccess(action: AccountView | 'logout', credentials: Record<string, string>) {
  await postCredentials(action, credentials);
  sessions?.postMessage('changed');
  resetView();
}

export { bindSession, resetView, scheduleExpiry, updateAccess };
