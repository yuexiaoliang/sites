import { reactive, nextTick, watch, shallowRef, computed } from 'vue';
import { locale, ui } from '../i18n.ts';
import { ApiError } from '../api.ts';
import { errors, ValidationError } from '../../shared/errors.ts';

type Phase = 'loading' | 'saving' | 'synced' | 'error';
type Status = keyof typeof ui.value.status;
const failure = shallowRef<{ reason: unknown; unsaved: boolean } | null>(null);
export const feedback = reactive({
  phase: 'loading' as Phase,
  status: 'loading' as Status,
  error: computed(() => {
    if (!failure.value) return '';
    const message = errorMessage(failure.value.reason);
    return failure.value.unsaved ? ui.value.feedback.unsaved(message) : message;
  }),
  toast: '',
  announcement: '',
});

export function setSaveState(status: Status, phase: Phase) {
  feedback.phase = phase;
  feedback.status = status;
}

export function setError(reason: unknown, unsaved = false) {
  failure.value = reason === null ? null : { reason, unsaved };
}

export function errorMessage(error: unknown) {
  if (error instanceof ValidationError) return errors[locale.value][error.code];
  if (error instanceof ApiError) {
    if (error.code) return errors[locale.value][error.code];
    return error.message || ui.value.feedback.httpError(error.status);
  }
  if (error instanceof TypeError) return ui.value.feedback.network;
  if (error instanceof SyntaxError) return errors[locale.value].invalidResponse;
  return error instanceof Error ? error.message : ui.value.feedback.retry;
}

watch(locale, () => {
  hideToast();
  feedback.announcement = '';
});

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
