import { ui } from '../i18n.ts';
import { state, locate, type Dialog } from '../state.ts';

export function editorCopy(view: Dialog, article: boolean) {
  const { account, editor, engines, board } = ui.value;
  switch (view.type) {
    case 'setup':
      return [account.adminSetup, account.setupHint];
    case 'login':
      return [account.adminSignIn, account.loginHint];
    case 'password':
      return [account.adminChange, account.passwordHint];
    case 'engines':
      return [engines.title, engines.help];
    case 'engine':
      return [view.id ? engines.edit : engines.add, engines.hint];
    case 'link':
      if (article)
        return [
          view.id ? editor.editArticle : editor.addArticle,
          view.draftSection ? editor.firstArticle(view.draftSection.name) : editor.articleHint,
        ];
      return [view.id ? editor.editLink : editor.addLink, editor.editLinkHint];
    case 'section': {
      const current = state.data.sections.find((s) => s.id === view.id);
      return current
        ? [editor.editSection, editor.contains(current.links.length)]
        : [board.newSection, editor.newSectionHint];
    }
    case 'actions': {
      const current = locate(view.id);
      return [current?.link.name, editor.currentSection(current?.section.name ?? '')];
    }
    case 'move':
      return [
        view.ids.length > 1 ? editor.moveMultiple(view.ids.length) : editor.moveLink,
        editor.chooseDestination,
      ];
  }
}
