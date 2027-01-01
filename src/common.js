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
      checkRoundTitle: 'Check for incomplete analyses (Shift+click to refresh all)',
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
      checkRoundTitle: 'Verificar análises incompletas (Shift+clique para atualizar tudo)',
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
    search() {
      const native = document.querySelector('.relay-tour__side__search svg');
      if (native) return native.cloneNode(true);

      // The manager can render before the native search control.
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d', 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '2.5');
      path.setAttribute('stroke-linecap', 'round');
      svg.append(path);
      return svg;
    },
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
    lbt.events.emit('chapter.action', { id: d, action: t });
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
    lbt.onRender('manager.render', () => {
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
        .attr({ title, 'aria-label': title })
        .prop('disabled', disabled())
        .on('click', e => {
          e.preventDefault();
          e.stopPropagation();
          const id = lbt.roundId();
          if (id && !$btn.prop('disabled')) onClick(id, $btn, e);
        });
      if (typeof icon === 'function') {
        const svg = icon();
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        $btn.append(svg);
      } else $btn.attr('data-icon', icon);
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

  // A result change only needs the buttons on that row. A list replacement
  // also needs to discover any rows that were not present at startup.
  // Capture before the native chapter row handles a click. Only buttons
  // created here are eligible, even if another element copies their classes.
  const chapterActions = new WeakMap();
  document.addEventListener('click', event => {
    const btn = event.target.closest?.('button');
    const action = chapterActions.get(btn);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    const row = btn.parentElement;
    if (btn.disabled || !row?.matches(CHAPTER_ROWS) || !row.querySelector(':scope > .act:not([class*="lbt-"])')) return;
    btn.blur();
    action($(row), $(btn), event);
  }, true);

  lbt.addChapterButton = ({ className, icon, title, onClick, update }) =>
    lbt.onRender('chapters.render', changes => {
      const rows = changes ? changes.keys() : document.querySelectorAll(CHAPTER_ROWS);
      for (const row of rows) {
        if (!row.matches(CHAPTER_ROWS)) continue;
        const $row = $(row);
        let $btn = $row.children(`.${className}`);
        const $gear = $row.children('.act').not('[class*="lbt-"]');
        if (!$gear.length) {
          $btn.remove();
          continue;
        }
        if (!$btn.length) {
          $btn = $('<button type="button">')
            .addClass(`act ${className}`)
            .attr({ 'data-icon': icon, title, 'aria-label': title });
          chapterActions.set($btn[0], onClick);
          $gear.before($btn);
        }
        update?.($btn, $row, changes?.get(row));
      }
    });

  /** All buttons of a feature currently in the list, with their row. */
  lbt.eachChapterButton = (className, fn) =>
    $(`${CHAPTER_ROWS} > .${className}`).each((_, btn) => fn($(btn), $(btn).parent()));

  // ---- DOM watching -----------------------------------------------------------
  // Lichess re-renders with snabbdom, so features re-inject on DOM changes.
  const watchers = new Map([
    ['.relay-admin', 'manager.render'],
    ['.study__chapters', 'chapters.render'],
    ['.relay-admin, .study__side, .study__chapters, .relay-games', 'boards.render'],
  ]);
  let round = lbt.roundId();
  const pending = new Set();
  const dirty = new Set();
  let rebuild = false;

  // Render once on registration, then only when the corresponding panel changes.
  lbt.onRender = (name, fn) => {
    const unsubscribe = lbt.events.on(name, fn);
    if (!document.hidden) fn();
    return unsubscribe;
  };

  let frame;
  function run() {
    frame = undefined;
    if (!window.document?.body || document.hidden) return;
    // Share each changed chapter's result between the summary and its icon.
    const changes = rebuild ? null : new Map();
    if (changes) {
      for (const row of dirty) {
        if (row.matches(CHAPTER_ROWS)) changes.set(row, lbt.chapterResult($(row)));
        else if (row.matches('.relay-games > a.relay-game')) changes.set(row, undefined);
      }
    }
    dirty.clear();
    rebuild = false;
    if (pending.has('manager.render')) {
      const id = lbt.roundId();
      if (round !== id) {
        const previous = round;
        round = id;
        lbt.events.emit('round.change', { previous, id });
      }
    }
    for (const name of pending) lbt.events.emit(name, changes);
    pending.clear();
  }

  const ignore = '.lbt-manager, .relay-admin .log, .mini-game__clock';
  const decorations = '.lbt-manager, .lbt-delete-chapter, .lbt-reanalyse-chapter';
  const observer = new MutationObserver(records => {
    if (!window.document?.body) return;
    for (const record of records) {
      const target = record.target;
      const el = target.nodeType === 1 ? target : target.parentElement;
      if (!el?.isConnected || el.closest(ignore)) continue;
      const added = Array.from(record.addedNodes);
      const nodes = added.concat(Array.from(record.removedNodes));
      if (nodes.length && nodes.every(n => n.nodeType === 1 && n.matches('.log, .mini-game__clock'))) continue;
      // Ignore our own insertions, but repair controls removed by a redraw.
      if (!record.removedNodes.length && added.length &&
          added.every(n => n.nodeType === 1 && n.matches(decorations))) continue;

      const row = el.closest(CHAPTER_ROWS + ', .relay-games > a.relay-game');
      for (const [selector, name] of watchers) {
        if (!el.closest(selector) && !nodes.some(n => n.nodeType === 1 &&
            (n.matches(selector) || n.querySelector(selector)))) continue;
        if (row && record.type !== 'attributes') dirty.add(row);
        else rebuild = true;
        pending.add(name);
      }
    }
    if (frame === undefined && pending.size) frame = requestAnimationFrame(run);
  });

  function observe() {
    observer.observe(document.body, {
      childList: true, subtree: true, characterData: true, attributeFilter: ['href'],
    });
  }

  // Background scans continue. Reconcile once on return instead of keeping
  // detached rows and a backlog of mutations from the hidden tab.
  if (!document.hidden) observe();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      dirty.clear();
      pending.clear();
    } else {
      observe();
      rebuild = true;
      for (const name of watchers.values()) pending.add(name);
      run();
    }
    lbt.events.emit('page.visibility', !document.hidden);
  });
})();
