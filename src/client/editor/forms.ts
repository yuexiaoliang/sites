import { ui } from '../i18n.ts';
import { ref } from 'vue';
import { validateEngine } from '../../shared/search.ts';
import { LINK_NAME_LIMIT } from '../../shared/collection.ts';
import { allowMove } from '../board/move.ts';
import { commit } from '../collection.ts';
import { updateAccess } from '../session.ts';
import { state, engines, chooseEngine, locate, type EditView, type Dialog } from '../state.ts';
import { normalizeUrl, uid } from '../ui/elements.ts';
import { animate } from '../ui/motion.ts';
import { errorMessage } from '../ui/feedback.ts';
import { closeDialog } from './dialog.ts';

type Fields = Record<string, string>;
async function saveItem(dialog: EditView, fields: Fields) {
  const name = fields.name.trim();
  if (!name) throw new Error(ui.value.editor.requiredName);
  const draftSection = dialog.type === 'link' ? dialog.draftSection : undefined;
  const target =
    draftSection ?? state.data.sections.find((section) => section.id === fields.section);
  const { id, type } = dialog;
  const url =
    type === 'engine'
      ? validateEngine({ name, url: fields.url }).url
      : type === 'link'
        ? normalizeUrl(fields.url)
        : '';
  const visibility = {
    shared: target?.private && fields.visibility === 'shared' ? true : undefined,
    private: fields.visibility === 'private' ? true : undefined,
  };
  if (type === 'link' && (!target || (id && !allowMove([id], target, visibility)))) return;
  await closeDialog();
  commit(
    () => {
      switch (type) {
        case 'engine': {
          const current = engines().find((item) => item.id === id);
          if (current) Object.assign(current, { name, url });
          else {
            const entry = { id: uid(), name, url };
            engines().push(entry);
            chooseEngine(entry.id);
          }
          break;
        }
        case 'section': {
          const current = state.data.sections.find((section) => section.id === id);
          const values = {
            name,
            private: fields.private === 'on',
            layout: fields.layout === 'articles' ? ('articles' as const) : undefined,
          };
          if (current) {
            Object.assign(current, values);
            if (!values.private) for (const link of current.links) delete link.shared;
          } else state.data.sections.push({ ...values, id: uid(), links: [] });
          break;
        }
        case 'link': {
          if (!target) return;
          if (draftSection) state.data.sections.push(draftSection);
          const current = id && locate(id);
          const values = {
            name,
            url,
            desc: fields.desc.trim(),
            ...visibility,
          };
          if (!current) {
            target.links.unshift({ ...values, id: uid() });
            if (target.layout === 'articles' && state.active !== 'all') state.active = target.id;
          } else {
            Object.assign(current.link, values);
            if (current.section !== target) {
              current.section.links = current.section.links.filter((item) => item.id !== id);
              target.links.push(current.link);
            }
          }
          break;
        }
      }
    },
    id ? ui.value.feedback.updated(name) : ui.value.feedback.added(name),
    true,
    !id && target?.layout === 'articles' ? target.id : undefined,
  );
}

export function useEditorForm(dialog: Dialog) {
  const error = ref('');
  const submitting = ref(false);
  function invalid(message: string, input: HTMLElement | null) {
    error.value = message;
    if (!input) return;
    input.setAttribute('aria-invalid', 'true');
    input.focus({ preventScroll: true });
    animate(
      input.closest('.field'),
      [
        { translate: '0 0' },
        { translate: '-3px 0', offset: 0.25 },
        { translate: '3px 0', offset: 0.55 },
        { translate: '0 0' },
      ],
      260,
      { channel: 'validation' },
    );
  }
  function reportInvalid(event: Event) {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
    if (field.form?.querySelector(':invalid') !== field) return;
    const label =
      field.closest('.field')?.querySelector('span')?.textContent || ui.value.editor.field;
    invalid(
      field.validity.valueMissing
        ? ui.value.editor.required(label)
        : field.validity.tooShort
          ? ui.value.account.passwordShort
          : ui.value.editor.checkValue,
      field,
    );
  }
  function clearInvalid(event: Event) {
    if (event.target instanceof HTMLElement && event.target.hasAttribute('aria-invalid')) {
      event.target.removeAttribute('aria-invalid');
      error.value = '';
    }
  }
  async function save(event: Event) {
    const form = event.currentTarget;
    if (!(form instanceof HTMLFormElement) || submitting.value) return;
    const fields: Fields = {};
    for (const [key, value] of new FormData(form))
      if (typeof value === 'string') fields[key] = value;
    if (dialog.type === 'link') {
      fields.name = fields.name.trim().replace(/[\r\n]+/g, ' ');
      if (fields.name.length > LINK_NAME_LIMIT)
        return invalid(
          ui.value.editor.nameTooLong(LINK_NAME_LIMIT),
          form.querySelector('[name="name"]'),
        );
    }
    submitting.value = true;
    try {
      switch (dialog.type) {
        case 'login':
        case 'setup':
        case 'password': {
          const { newPassword, repeat } = fields;
          if (newPassword !== repeat)
            return invalid(
              ui.value.account.passwordMismatch,
              form.querySelector('[name="repeat"]'),
            );
          delete fields.repeat;
          await updateAccess(dialog.type, fields);
          break;
        }
        case 'engine':
        case 'section':
        case 'link':
          if (state.admin) await saveItem(dialog, fields);
      }
    } catch (reason) {
      const field =
        fields.name === undefined ? 'input' : fields.name.trim() ? '[name="url"]' : '[name="name"]';
      invalid(errorMessage(reason), form.querySelector(field));
    } finally {
      submitting.value = false;
    }
  }
  return { error, submitting, save, reportInvalid, clearInvalid };
}
