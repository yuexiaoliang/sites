import { ui } from './i18n.ts';
import { loadData, saveData } from './collection.ts';
import { openDialog } from './editor/dialog.ts';
import { resetView, updateAccess } from './session.ts';
import { state, type AccountView } from './state.ts';
import { notify } from './ui/feedback.ts';
export function retry() {
  if (state.conflict) {
    if (window.confirm(ui.value.feedback.reload)) resetView();
  } else if (state.ready) saveData();
  else loadData();
}

export async function accountAction(action: AccountView | 'logout') {
  if (action === 'logout' || action === 'password') {
    await state.saving;
    if (state.persisted < state.revision && !window.confirm(ui.value.feedback.discard)) return;
    if (action === 'logout') {
      try {
        await updateAccess('logout', {});
      } catch {
        notify(ui.value.account.logoutFailed);
      }
      return;
    }
  }
  return openDialog({ type: action });
}
