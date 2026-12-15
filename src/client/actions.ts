import { loadData, saveData } from './collection.ts';
import { openDialog } from './editor/dialog.ts';
import { resetView, updateAccess } from './session.ts';
import { state, type AccountView } from './state.ts';
import { notify } from './ui/feedback.ts';
export function retry() {
  if (state.conflict) {
    if (window.confirm('重新加载会丢弃此页面未保存的修改。要加载最新版本吗？')) resetView();
  } else if (state.ready) saveData();
  else loadData();
}

export async function accountAction(action: AccountView | 'logout') {
  if (action === 'logout' || action === 'password') {
    await state.saving;
    if (
      state.persisted < state.revision &&
      !window.confirm('当前页面有未保存的修改。继续会放弃这些修改，确定吗？')
    )
      return;
    if (action === 'logout') {
      try {
        await updateAccess('logout', {});
      } catch {
        notify('退出失败，请检查网络后重试');
      }
      return;
    }
  }
  return openDialog({ type: action });
}
