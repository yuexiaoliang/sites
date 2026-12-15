import { reactive, nextTick } from 'vue';
type Phase = 'loading' | 'saving' | 'synced' | 'error';
export const feedback = reactive({
  phase: 'loading' as Phase,
  status: '加载中…',
  error: '',
  toast: '',
  announcement: '',
});
export const setSaveState = (status: string, phase: Phase) =>
  Object.assign(feedback, { phase, status });
export function setError(message: string) {
  feedback.error = message;
}
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : '操作失败，请稍后重试';
}
let toastTimer: number | undefined;
export async function speak(message: string) {
  feedback.announcement = '';
  await nextTick();
  feedback.announcement = message;
}
export function hideToast() {
  clearTimeout(toastTimer);
  feedback.toast = '';
}
function dismissToast() {
  if (document.querySelector('#toast :focus')) toastTimer = window.setTimeout(dismissToast, 4000);
  else hideToast();
}
export function notify(message: string) {
  clearTimeout(toastTimer);
  speak(message);
  feedback.toast = message;
  toastTimer = window.setTimeout(dismissToast, 6500);
}
