// Scan finished games or request missing analyses. Neither action clears any data.
(() => {
  'use strict';
  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { $, t } = lbt;
  let running = false;

  function setRunning(value) {
    running = value;
    $('.lbt-analyse-round, .lbt-check-round, .lbt-ongoing').prop('disabled', value);
  }

  // thinkTime measures time since the last move, not missed source syncs.
  lbt.showOngoing = async () => {
    const id = lbt.roundId();
    if (!id || running) return;
    if (lbt.retrySeconds()) return lbt.roundReport(id, [], [], true);
    setRunning(true);
    try {
      lbt.roundProgress(id, t('checking'), 0, 0);
      const study = await lbt.loadStudy(id);
      if (!study || id !== lbt.roundId()) return;
      const chapters = study.chapters;
      const empty = chapters.length === 1 && chapters[0].name === 'Chapter 1';
      const games = empty ? [] : chapters
        .map((c, i) => ({ ...c, board: i + 1 }))
        .filter(c => (!c.status || c.status === '*') && /^\w{8}$/.test(c.id));
      for (const game of games) {
        if (!game.lastMove || !Number.isFinite(game.thinkTime) || game.thinkTime < 0) game.thinkTime = -1;
      }
      games.sort((a, b) => b.thinkTime - a.thinkTime);
      const items = games.map(({ id, board, name, thinkTime }) => ({
        id,
        label: '#' + board + ' ' + (name || id),
        reason: thinkTime < 0 ? t('noMoveTime') :
          Math.floor(thinkTime / 60) + ' min ' + Math.floor(thinkTime % 60) + ' s',
      }));
      const time = new Date(study.fetchedAt ?? Date.now()).toLocaleTimeString();
      const lines = items.length ? [t('moveAge') + ' · ' + time, t('moveAgeHint')] : [t('noOngoing')];
      lbt.roundReport(id, lines, items, false);
    } catch (error) {
      if (id !== lbt.roundId()) return;
      const limited = lbt.retrySeconds() > 0;
      lbt.roundReport(id, limited ? [] : [t('analyseRoundError')], [], limited);
    } finally {
      setRunning(false);
    }
  };

  // Two characters per half-move in the recorded path. The first tree part
  // is the initial position, including when a game starts from a custom FEN.
  function coverage(serverEval, tree) {
    if (!serverEval) return 'missing';
    if (serverEval.done === false) return 'pending';
    const { path, done } = serverEval;
    if (done !== true) return 'unknownState';
    if (typeof path !== 'string' || !path.length || path.length % 2) return 'unknownPath';
    if (!Array.isArray(tree) || !tree.length || !Number.isInteger(tree[0]?.ply) ||
        !tree.every((node, i) => node?.ply === tree[0].ply + i)) return 'unknownTree';
    const requested = path.length / 2;
    const current = tree.length - 1;
    if (requested > current) return 'unknownLonger';
    return requested < current ? 'short' : 'matched';
  }

  function liveResult(chapter) {
    return chapter.tags.find(tag => /^result$/i.test(tag?.[0]))?.[1];
  }

  function assess(study) {
    const { chapter, treeParts } = study;
    if (!Array.isArray(chapter?.tags)) return null;
    const result = liveResult(chapter);
    if (!result || result === '*') return { state: 'reopened' };
    const state = coverage(chapter.serverEval, treeParts);
    let reason = t('coverage_' + state);
    if (state === 'short' || state === 'unknownLonger')
      reason += ' · ' + chapter.serverEval.path.length / 2 + '/' + (treeParts.length - 1) + ' ' + t('plies');
    return { state, reason, name: chapter.name };
  }

  async function analyse(roundId, checkOnly, force = false) {
    if (running || roundId !== lbt.roundId()) return;
    if (lbt.retrySeconds()) return lbt.roundReport(roundId, [], [], true);
    setRunning(true);
    const totals = { short: 0, matched: 0, pending: 0, missing: 0, unknown: 0 };
    const items = [];
    let sent = 0, failed = 0, skipped = 0, processed = 0, total = 0;
    let error = '';
    const label = t(checkOnly ? 'checking' : 'analysing');
    try {
      if (!checkOnly && !await lbt.confirm(t('analyseRoundConfirm'), t('analyseRoundOk'), t('cancel'))) return;
      if (roundId !== lbt.roundId()) return;
      lbt.roundProgress(roundId, label, 0, 0);
      const previews = await lbt.loadStudy(roundId, undefined, true);
      if (!previews || roundId !== lbt.roundId()) return;
      const finished = previews.chapters.map((c, i) => ({ ...c, board: i + 1 }))
        .filter(c => c.status && c.status !== '*');
      total = finished.length;
      for (const [index, game] of finished.entries()) {
        const { id, board, name } = game;
        if (roundId !== lbt.roundId()) return;
        processed = index;
        lbt.roundProgress(roundId, label, processed, total);
        if (typeof id !== 'string' || !/^\w{8}$/.test(id)) {
          failed++;
          continue;
        }
        // A write always requires a fresh read. Its assessment can still
        // serve a subsequent read-only scan of the same position.
        const assessment = await lbt.readAssessment(roundId, game, assess, !checkOnly || force);
        if (roundId !== lbt.roundId()) return;
        if (assessment?.state === 'reopened') continue;
        if (!assessment) {
          failed++;
          continue;
        }
        const { state, reason } = assessment;
        if (checkOnly) {
          const unknown = state.startsWith('unknown');
          totals[unknown ? 'unknown' : state]++;
          if (unknown || state === 'short' || state === 'missing')
            items.push({ id, label: '#' + board + ' ' + (assessment.name || name || id), reason });
        } else if (state !== 'missing') skipped++;
        else if (lbt.sendToStudy('requestAnalysis', id)) sent++;
        else {
          error = t('socketError');
          break;
        }
      }
    } catch (e) {
      if (!lbt.retrySeconds()) {
        console.error('[Lichess Broadcaster Tools]', e);
        error = t('analyseRoundError');
      }
    } finally {
      setRunning(false);
    }
    if (roundId !== lbt.roundId()) return;
    const lines = checkOnly
      ? Object.entries(totals).map(([key, count]) => t('coverage_' + key) + ': ' + count)
      : [t('analyseRoundDone') + ': ' + sent, t('alreadyAnalysed') + ': ' + skipped];
    if (failed) lines.push(t('analyseRoundFailed') + ': ' + failed);
    if (error) lines.push(error);
    const limited = lbt.retrySeconds() > 0;
    if (error || limited) lines.unshift(label + ' ' + processed + '/' + total);
    lbt.roundReport(roundId, lines, items, limited);
  }

  for (const checkOnly of [false, true]) {
    lbt.addManagerButton({
      className: checkOnly ? 'lbt-check-round' : 'lbt-analyse-round',
      icon: checkOnly ? lbt.icons.search : lbt.icons.microscope,
      title: t(checkOnly ? 'checkRoundTitle' : 'analyseRoundTitle'),
      disabled: () => running,
      onClick: (id, _, event) => analyse(id, checkOnly, event?.shiftKey),
    });
  }
})();
