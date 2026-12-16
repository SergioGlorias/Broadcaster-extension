// Lichess Broadcaster Tools — shared helpers (MAIN world)
// Exposed on window.__lbt for the feature scripts loaded after this one.

(() => {
  'use strict';

  const lbt = (window.__lbt ??= {});

  // ---- i18n -----------------------------------------------------------------
  // chrome.i18n is not available in the MAIN world, so follow the language the
  // user chose on Lichess (<html lang="...">).
  const MESSAGES = {
    en: {
      ok: 'OK',
      cancel: 'Cancel',
      resetTitle: 'Reset round',
      resetConfirm:
        'Reset this round?\nAll games will be deleted and the sync will start again from the source.',
      resetOk: 'Reset',
      deleteChapterTitle: 'Delete chapter',
      deleteChapterConfirm: 'Delete chapter {chapter}?',
      deleteChapterWarning: 'This cannot be undone.',
      deleteChapterOk: 'Delete',
      socketError: 'Could not reach the Lichess server. Reload the page and try again.',
    },
    pt: {
      ok: 'OK',
      cancel: 'Cancelar',
      resetTitle: 'Reiniciar ronda',
      resetConfirm:
        'Reiniciar esta ronda?\nTodos os jogos serão apagados e a sincronização recomeça a partir da fonte.',
      resetOk: 'Reiniciar',
      deleteChapterTitle: 'Apagar capítulo',
      deleteChapterConfirm: 'Apagar o capítulo {chapter}?',
      deleteChapterWarning: 'Esta ação não pode ser desfeita.',
      deleteChapterOk: 'Apagar',
      socketError: 'Não foi possível contactar o servidor do Lichess. Recarregue a página e tente novamente.',
    },
  };
  const lang = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  lbt.t = (key) => (MESSAGES[lang] ?? MESSAGES.en)[key] ?? MESSAGES.en[key] ?? key;

  // ---- Icons ----------------------------------------------------------------
  // https://lichess.org/assets/oops/font.html
  lbt.icons = {
    reload: '',
    trash: '',
  };

  // ---- HTML -----------------------------------------------------------------
  lbt.escapeHtml = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const textToHtml = (s) => lbt.escapeHtml(s).replace(/\n/g, '<br>');

  // ---- Dialogs (Lichess's own, with native fallbacks) -----------------------

  /** Plain-text confirm using lichess.dialog.confirm. */
  lbt.confirm = async (msg, ok = lbt.t('ok'), cancel = lbt.t('cancel')) => {
    const dialog = window.lichess?.dialog;
    if (dialog?.confirm) return dialog.confirm(msg, ok, cancel);
    return window.confirm(msg);
  };

  /**
   * Confirm whose message is trusted HTML (escape any user data first).
   * Mirrors lichess.dialog.confirm, built with lichess.dialog.domDialog.
   * `danger` makes the OK button red and focuses Cancel instead.
   */
  lbt.confirmHtml = async (html, { ok = lbt.t('ok'), cancel = lbt.t('cancel'), danger = false, plainText } = {}) => {
    const dialog = window.lichess?.dialog;
    if (!dialog?.domDialog) return window.confirm(plainText ?? html.replace(/<[^>]*>/g, ''));
    const dlg = await dialog.domDialog({
      htmlText:
        `<div>${html}</div>` +
        `<span><button class="button button-empty cancel">${lbt.escapeHtml(cancel)}</button>` +
        `<button class="button ok${danger ? ' button-red' : ''}">${lbt.escapeHtml(ok)}</button></span>`,
      class: 'alert',
      modal: true,
      show: true,
      focus: danger ? '.cancel' : '.ok',
      actions: [
        { selector: '.cancel', result: 'cancel' },
        { selector: '.ok', result: 'ok' },
      ],
    });
    return dlg.returnValue === 'ok';
  };

  lbt.alert = async (msg) => {
    const dialog = window.lichess?.dialog;
    if (dialog?.alert) return dialog.alert(msg);
    window.alert(msg);
  };

  lbt.textToHtml = textToHtml;

  // ---- DOM watching -----------------------------------------------------------
  // Lichess re-renders with snabbdom, so features re-inject on DOM changes.
  const injectors = [];
  let scheduled = false;
  const run = () => {
    scheduled = false;
    for (const fn of injectors) {
      try {
        fn();
      } catch (e) {
        console.error('[Lichess Broadcaster Tools]', e);
      }
    }
  };
  lbt.onDomChange = (fn) => {
    injectors.push(fn);
    fn();
  };
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(run);
  }).observe(document.body, { childList: true, subtree: true });
})();
