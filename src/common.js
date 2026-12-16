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
      reanalyseTitle: 'Clear and re-analyse',
      reanalyseConfirm: 'Re-analyse chapter {chapter}?',
      reanalyseSteps:
        '1. Delete all comments, glyphs and the current computer analysis\n2. Delete all variations (keeps the main line)\n3. Request a new computer analysis',
      reanalyseOk: 'Re-analyse',
      clearTitle: 'Clear annotations and variations (game in progress)',
      clearConfirm: 'Clear chapter {chapter}?',
      clearSteps:
        '1. Delete all comments, glyphs and the current computer analysis\n2. Delete all variations (keeps the main line)\n\nNo analysis is requested: the game is still in progress.',
      clearOk: 'Clear',
      reanalyseFailed: 'Step "{step}" was not confirmed by the server. The remaining steps were cancelled.',
      stepClearAnnotations: 'Clear annotations',
      stepClearVariations: 'Clear variations',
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
      reanalyseTitle: 'Limpar e voltar a analisar',
      reanalyseConfirm: 'Voltar a analisar o capítulo {chapter}?',
      reanalyseSteps:
        '1. Apagar todos os comentários, símbolos e a análise de computador atual\n2. Apagar todas as variantes (mantém a linha principal)\n3. Pedir uma nova análise de computador',
      reanalyseOk: 'Analisar',
      clearTitle: 'Limpar anotações e variantes (jogo a decorrer)',
      clearConfirm: 'Limpar o capítulo {chapter}?',
      clearSteps:
        '1. Apagar todos os comentários, símbolos e a análise de computador atual\n2. Apagar todas as variantes (mantém a linha principal)\n\nNão é pedida análise: o jogo ainda está a decorrer.',
      clearOk: 'Limpar',
      reanalyseFailed: 'O passo "{step}" não foi confirmado pelo servidor. Os restantes passos foram cancelados.',
      stepClearAnnotations: 'Limpar anotações',
      stepClearVariations: 'Limpar variantes',
    },
  };
  const lang = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  lbt.t = (key) => (MESSAGES[lang] ?? MESSAGES.en)[key] ?? MESSAGES.en[key] ?? key;

  // ---- Icons ----------------------------------------------------------------
  // https://lichess.org/assets/oops/font.html
  lbt.icons = {
    reload: '\ue078', // Reload
    trash: '\ue04f', // Trash
    microscope: '\ue01f', // Microscope
    lineGraph: '\ue017', // LineGraph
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

  // ---- Study chapter list ---------------------------------------------------

  /** "3. White - Black" from a chapter row of div.study-list. */
  lbt.chapterLabel = (row) => {
    const num = row.querySelector(':scope > span')?.textContent.trim();
    const name = row.querySelector(':scope > h3')?.textContent.trim() || '?';
    return num ? `${num}. ${name}` : name;
  };

  /** Confirm question with the chapter name highlighted, e.g. "Delete chapter <b>3. X</b>?" */
  lbt.chapterQuestionHtml = (template, row) =>
    lbt
      .escapeHtml(template)
      .replace('{chapter}', `<strong class="lbt-chapter-name">${lbt.escapeHtml(lbt.chapterLabel(row))}</strong>`);

  /**
   * Adds a button (made by `create(row)`) to every chapter row the user can
   * edit, i.e. rows that have Lichess's gear (.act) button.
   */
  lbt.addChapterButton = (className, create) =>
    lbt.onDomChange(() => {
      const rows = document.querySelectorAll('.study__chapters .study-list > button[data-id]');
      for (const row of rows) {
        if (row.querySelector(`:scope > .${className}`)) continue;
        const gear = row.querySelector(':scope > .act:not([class*="lbt-"])');
        if (!gear) continue;
        gear.before(create(row));
      }
    });

  /** Icon button styled like Lichess's chapter gear (.act). */
  lbt.chapterActButton = (className, icon, title, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `act ${className}`;
    btn.dataset.icon = icon;
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.addEventListener('click', (e) => {
      // The chapter row is itself a button: don't open the chapter.
      e.preventDefault();
      e.stopPropagation();
      btn.blur();
      if (btn.disabled) return;
      onClick(btn);
    });
    return btn;
  };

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
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
