// Lichess Broadcaster Tools — shared helpers (MAIN world)
// Exposed on window.__lbt for the feature scripts loaded after this one.

(() => {
  'use strict';

  const lbt = (window.__lbt ??= {});

  // cash (https://github.com/fabiospampinato/cash) is the jQuery-like library
  // Lichess loads on every page (public/javascripts/vendor/cash.min.js) and
  // exposes as window.cash / window.$. We reuse it instead of shipping our own.
  const $ = window.cash;
  if (!$) {
    console.error('[Lichess Broadcaster Tools] cash not found on this page: extension disabled.');
    return;
  }
  lbt.$ = $;

  // ---- i18n -----------------------------------------------------------------
  // chrome.i18n is not available in the MAIN world, so follow the language the
  // user chose on Lichess (<html lang="...">).
  const MESSAGES = {
    en: {
      ok: 'OK',
      cancel: 'Cancel',
      resetTitle: 'Reset round',
      roundSummary: 'Total · Finished · Ongoing',
      ongoingTitle: 'Show time since last move',
      moveAge: 'Time since last move',
      moveAgeHint: 'Snapshot only. A long think does not confirm an orphan board.',
      noMoveTime: 'Last move time unavailable',
      noOngoing: 'No ongoing games',
      checkRoundTitle: 'Check for incomplete analyses',
      checking: 'Checking games…',
      analysing: 'Processing games…',
      alreadyAnalysed: 'Analysed or pending',
      closeReport: 'Close report',
      retryReady: 'You can retry now.',
      coverage_short: 'Possibly incomplete',
      coverage_matched: 'Matching game length',
      coverage_pending: 'Pending',
      coverage_missing: 'No analysis',
      coverage_unknown: 'Unable to compare',
      coverage_unknownState: 'Unknown analysis status',
      coverage_unknownPath: 'Missing or invalid analysis path',
      coverage_unknownTree: 'Missing or invalid main line',
      coverage_unknownLonger: 'Analysis longer than game',
      plies: 'half-moves',
      analyseRoundTitle: 'Analyse finished games without computer analysis',
      analyseRoundConfirm: 'Request computer analysis for all finished games in this round?\nGames with pending or completed analysis will be skipped.',
      analyseRoundOk: 'Analyse',
      analyseRoundDone: 'Analysis requests sent',
      analyseRoundFailed: 'Games that could not be checked',
      rateLimited: 'Lichess request limit reached (429). Try again in {seconds} s.',
      analyseRoundError: 'Check incomplete. Try again later.',
      resetConfirm:
        'Reset this round?\nAll games will be deleted and the sync will start again from the source.',
      resetOk: 'Reset',
      deleteChapterTitle: 'Delete chapter',
      deleteChapterConfirm: 'Delete chapter {chapter}?',
      deleteChapterWarning: 'This cannot be undone.',
      deleteChapterOk: 'Delete',
      socketError: 'Lichess socket not available (lichess.pubsub). Reload the page and try again.',
      reanalyseTitle: 'Clear and re-analyse (Shift+click: clear only)',
      reanalyseConfirm: 'Re-analyse chapter {chapter}?',
      reanalyseSteps:
        '1. Delete all comments, glyphs and the current computer analysis\n2. Delete all variations (keeps the main line)\n3. Request a new computer analysis',
      reanalyseOk: 'Re-analyse',
      clearTitle: 'Clear annotations and variations (game in progress)',
      clearConfirm: 'Clear chapter {chapter}?',
      clearSteps:
        '1. Delete all comments, glyphs and the current computer analysis\n2. Delete all variations (keeps the main line)\n\nNo analysis is requested: the game is still in progress.',
      clearOk: 'Clear',
      clearShiftTitle: 'Clear annotations and variations (Shift: no analysis)',
      clearShiftSteps:
        '1. Delete all comments, glyphs and the current computer analysis\n2. Delete all variations (keeps the main line)\n\nNo analysis is requested (Shift+click).',
    },
    pt: {
      ok: 'OK',
      cancel: 'Cancelar',
      resetTitle: 'Reiniciar ronda',
      roundSummary: 'Total · Terminadas · Em curso',
      ongoingTitle: 'Ver tempo desde o último lance',
      moveAge: 'Tempo desde o último lance',
      moveAgeHint: 'Um jogador pode estar a pensar. Estes tempos não confirmam uma falha da fonte.',
      noMoveTime: 'Hora do último lance indisponível',
      noOngoing: 'Sem partidas em curso',
      checkRoundTitle: 'Verificar análises incompletas',
      checking: 'A verificar partidas…',
      analysing: 'A processar partidas…',
      alreadyAnalysed: 'Analisadas ou pendentes',
      closeReport: 'Fechar relatório',
      retryReady: 'Já podes tentar novamente.',
      coverage_short: 'Possivelmente incompletas',
      coverage_matched: 'Com o mesmo número de lances',
      coverage_pending: 'Pendentes',
      coverage_missing: 'Sem análise',
      coverage_unknown: 'Sem dados para comparar',
      coverage_unknownState: 'Estado da análise desconhecido',
      coverage_unknownPath: 'Caminho da análise ausente ou inválido',
      coverage_unknownTree: 'Linha principal ausente ou inválida',
      coverage_unknownLonger: 'Análise mais longa do que a partida',
      plies: 'meios-lances',
      analyseRoundTitle: 'Analisar partidas terminadas sem análise de computador',
      analyseRoundConfirm: 'Pedir análise de computador para todas as partidas terminadas desta ronda?\nAs partidas com análise pendente ou concluída serão ignoradas.',
      analyseRoundOk: 'Analisar',
      analyseRoundDone: 'Pedidos de análise enviados',
      analyseRoundFailed: 'Partidas que não foi possível verificar',
      rateLimited: 'Limite de pedidos do Lichess atingido (429). Tenta novamente daqui a {seconds} s.',
      analyseRoundError: 'Verificação incompleta. Tente novamente mais tarde.',
      resetConfirm:
        'Reiniciar esta ronda?\nTodos os jogos serão apagados e a sincronização recomeça a partir da fonte.',
      resetOk: 'Reiniciar',
      deleteChapterTitle: 'Apagar capítulo',
      deleteChapterConfirm: 'Apagar o capítulo {chapter}?',
      deleteChapterWarning: 'Esta ação não pode ser desfeita.',
      deleteChapterOk: 'Apagar',
      socketError: 'O socket do Lichess não está disponível (lichess.pubsub). Recarregue a página e tente novamente.',
      reanalyseTitle: 'Limpar e voltar a analisar (Shift+clique: só limpar)',
      reanalyseConfirm: 'Voltar a analisar o capítulo {chapter}?',
      reanalyseSteps:
        '1. Apagar todos os comentários, símbolos e a análise de computador atual\n2. Apagar todas as variantes (mantém a linha principal)\n3. Pedir uma nova análise de computador',
      reanalyseOk: 'Analisar',
      clearTitle: 'Limpar anotações e variantes (jogo a decorrer)',
      clearConfirm: 'Limpar o capítulo {chapter}?',
      clearSteps:
        '1. Apagar todos os comentários, símbolos e a análise de computador atual\n2. Apagar todas as variantes (mantém a linha principal)\n\nNão é pedida análise: o jogo ainda está a decorrer.',
      clearOk: 'Limpar',
      clearShiftTitle: 'Limpar anotações e variantes (Shift: sem análise)',
      clearShiftSteps:
        '1. Apagar todos os comentários, símbolos e a análise de computador atual\n2. Apagar todas as variantes (mantém a linha principal)\n\nNão é pedida análise (Shift+clique).',
    },
  };
  const lang = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  lbt.t = (key) => (MESSAGES[lang] ?? MESSAGES.en)[key] ?? MESSAGES.en[key] ?? key;

  // ---- Icons ----------------------------------------------------------------
  // https://lichess.org/assets/oops/font.html
  lbt.icons = {
    search: '\ue057', // Search
    reload: '\ue078', // Reload
    trash: '\ue04f', // Trash
    microscope: '\ue01f', // Microscope
    lineGraph: '\ue017', // LineGraph
  };

  // ---- Study socket -----------------------------------------------------------
  // On broadcast pages Lichess exposes its pubsub to contributors as
  // window.lichess.pubsub (lila commit 3aaef3f). Emitting "socket.send" sends a
  // message on the page's own socket, exactly like the Lichess UI does.

  /** Sends {t, d} on the study socket. Returns false if pubsub is unavailable. */
  lbt.sendToStudy = (t, d) => {
    const pubsub = window.lichess?.pubsub;
    if (!pubsub?.emit) return false;
    pubsub.emit('socket.send', t, d);
    return true;
  };

  // ---- Dialogs (Lichess's own, with native fallbacks) -----------------------

  /** Plain-text confirm using lichess.dialog.confirm. */
  lbt.confirm = async (msg, ok = lbt.t('ok'), cancel = lbt.t('cancel')) => {
    const dialog = window.lichess?.dialog;
    if (dialog?.confirm) return dialog.confirm(msg, ok, cancel);
    return window.confirm(msg);
  };

  /**
   * Confirm dialog whose message is a cash collection (built with .text(), so
   * user data such as chapter names is always escaped). Mirrors
   * lichess.dialog.confirm, built with lichess.dialog.domDialog.
   * `danger` makes the OK button red and focuses Cancel instead.
   */
  lbt.confirmDialog = async ($message, { ok = lbt.t('ok'), cancel = lbt.t('cancel'), danger = false } = {}) => {
    const dialog = window.lichess?.dialog;
    if (!dialog?.domDialog) return window.confirm($message.text());

    const $content = $('<div>').append(
      $message,
      $('<span>').append(
        $('<button class="button button-empty cancel">').text(cancel),
        $('<button class="button ok">').toggleClass('button-red', danger).text(ok),
      ),
    );
    const dlg = await dialog.domDialog({
      htmlText: $content.html(),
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

  /**
   * Dialog message: `template` with {chapter} replaced by the highlighted
   * chapter name, plus optional extra text (newlines are kept).
   */
  lbt.chapterMessage = (template, label, extra) => {
    const [before, after = ''] = template.split('{chapter}');
    const $msg = $('<div>').append(
      document.createTextNode(before),
      $('<strong class="lbt-chapter-name">').text(label),
      document.createTextNode(after),
    );
    if (extra) $msg.append($('<div class="lbt-dialog-extra">').text(extra));
    return $msg;
  };

  lbt.roundGear = () => $('.relay-admin h2 a[href*="/broadcast/round/"][href$="/edit"]').first();
  lbt.roundId = ($gear = lbt.roundGear()) =>
    $gear.attr('href')?.match(/\/broadcast\/round\/(\w{8})\/edit$/)?.[1];

  lbt.addManagerButton = ({ className, icon, title, onClick, disabled = () => false }) =>
    lbt.onDomChange('.relay-admin', () => {
      const $gear = lbt.roundGear();
      if (!lbt.roundId($gear)) return;
      const $header = $gear.parent();
      let $tools = $header.children('.lbt-round-tools');
      if (!$tools.length) {
        $tools = $('<div class="lbt-round-tools">');
        $header.append($tools);
      }
      if ($tools.children('.' + className).length) return;
      const $btn = $('<button type="button">')
        .addClass('lbt-manager ' + className)
        .attr({ 'data-icon': icon, title, 'aria-label': title })
        .prop('disabled', disabled())
        .on('click', e => {
          e.preventDefault();
          e.stopPropagation();
          const id = lbt.roundId();
          if (id && !$btn.prop('disabled')) onClick(id, $btn);
        });
      // Keep the reset action last, including after a redraw.
      const $reset = $tools.children('.lbt-reset-round');
      if ($reset.length) $reset.before($btn);
      else $tools.append($btn);
    });

  // ---- Study chapter list ---------------------------------------------------

  const CHAPTER_ROWS = '.study__chapters .study-list > button[data-id]';

  /** "3. White - Black" from a chapter row of div.study-list. */
  lbt.chapterLabel = ($row) => {
    const num = $row.children('span').first().text().trim();
    const name = $row.children('h3').first().text().trim() || '?';
    return num ? `${num}. ${name}` : name;
  };

  /** Text of the chapter's <res> ("1-0", "*", ...), '' if none. */
  lbt.chapterResult = ($row) => $row.children('res').first().text().trim();

  /**
   * Adds a button (made by `create($row)`) to every chapter row the user can
   * edit, i.e. rows that have Lichess's gear (.act) button.
   */
  lbt.addChapterButton = (className, create) =>
    lbt.onDomChange('.study__chapters', () => {
      $(CHAPTER_ROWS).each((_, row) => {
        const $row = $(row);
        if ($row.children(`.${className}`).length) return;
        const $gear = $row.children('.act').not('[class*="lbt-"]');
        if ($gear.length) $gear.before(create($row));
      });
    });

  /** All buttons of a feature currently in the list, with their row. */
  lbt.eachChapterButton = (className, fn) =>
    $(`${CHAPTER_ROWS} > .${className}`).each((_, btn) => fn($(btn), $(btn).parent()));

  /** Icon button styled like Lichess's chapter gear (.act). `onClick($btn, event)` */
  lbt.chapterActButton = (className, icon, title, onClick) => {
    const $btn = $('<button type="button">')
      .addClass(`act ${className}`)
      .attr({ 'data-icon': icon, title, 'aria-label': title });
    $btn.on('click', (e) => {
      // The chapter row is itself a button: don't open the chapter.
      e.preventDefault();
      e.stopPropagation();
      $btn[0].blur();
      onClick($btn, e);
    });
    return $btn;
  };

  // ---- DOM watching -----------------------------------------------------------
  // Lichess re-renders with snabbdom, so features re-inject on DOM changes.
  const watchers = new Map();
  const pending = new Set();
  lbt.onDomChange = (selector, fn) => {
    if (!watchers.has(selector)) watchers.set(selector, []);
    watchers.get(selector).push(fn);
    fn();
  };

  function run() {
    for (const fn of pending) {
      try {
        fn();
      } catch (e) {
        console.error('[Lichess Broadcaster Tools]', e);
      }
    }
    pending.clear();
  }

  // The panels themselves can be replaced. Match both edits inside a panel
  // and a newly inserted subtree containing one.
  function affects(record, selector) {
    const target = record.target;
    const element = target.nodeType === 1 ? target : target.parentElement;
    if (element?.closest('.lbt-manager')) return false;
    if (element?.closest(selector)) return true;
    return Array.from(record.addedNodes).some(node =>
      node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector)),
    );
  }

  new MutationObserver(records => {
    const scheduled = pending.size > 0;
    for (const [selector, callbacks] of watchers) {
      if (!records.some(record => affects(record, selector))) continue;
      for (const fn of callbacks) pending.add(fn);
    }
    if (!scheduled && pending.size) requestAnimationFrame(run);
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributeFilter: ['href'] });
})();
