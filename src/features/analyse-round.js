// Request missing analyses without clearing any chapter data.
(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { $, t } = lbt;
  const CLASS = 'lbt-analyse-round';
  let running = false;

  async function loadStudy(roundId, chapterId) {
    const path = chapterId ? '/' + chapterId : '?chapters=1';
    const response = await fetch('/study/' + roundId + path, {
      headers: { Accept: 'application/web.lichess+json', 'X-Requested-With': 'XMLHttpRequest' },
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    // A chapter may have been deleted since the round was loaded.
    if (chapterId && [404, 410].includes(response.status)) return null;
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const { study } = await response.json();
    if (study.id !== roundId || (chapterId && study.chapter?.id !== chapterId))
      throw new Error('Unexpected study or chapter');
    return study;
  }

  async function analyse(roundId) {
    if (running || roundId !== lbt.roundId()) return;
    running = true;
    const buttons = () => $('.' + CLASS);
    buttons().prop('disabled', true);
    let sent = 0;
    let failed = 0;
    let error = '';
    try {
      const ok = await lbt.confirm(t('analyseRoundConfirm'), t('analyseRoundOk'), t('cancel'));
      if (!ok || roundId !== lbt.roundId()) return;

      // The visible chapter list can be filtered. Previews cover the whole round.
      const { chapters } = await loadStudy(roundId);
      const finished = chapters.filter(c => c.status && c.status !== '*');
      for (const [index, { id }] of finished.entries()) {
        if (roundId !== lbt.roundId()) return;
        buttons().text(` ${index + 1}/${finished.length}`);
        const study = typeof id === 'string' && /^\w{8}$/.test(id) ? await loadStudy(roundId, id) : null;
        if (roundId !== lbt.roundId()) return;
        const chapter = study?.chapter;
        if (!Array.isArray(chapter?.tags)) {
          failed++;
          continue;
        }
        // A pending evaluation also has serverEval. Recheck the live PGN result.
        const result = chapter.tags.find(tag => /^result$/i.test(tag?.[0]))?.[1];
        if (!result || result === '*' || chapter.serverEval) continue;
        if (!lbt.sendToStudy('requestAnalysis', id)) {
          error = t('socketError');
          break;
        }
        sent++;
      }
    } catch (e) {
      console.error('[Lichess Broadcaster Tools]', e);
      error = t('analyseRoundError');
    } finally {
      running = false;
      buttons().text('').prop('disabled', false);
    }
    if (roundId !== lbt.roundId()) return;
    const summary = [t('analyseRoundDone') + ': ' + sent];
    if (failed) summary.push(t('analyseRoundFailed') + ': ' + failed);
    if (error) summary.push(error);
    await lbt.alert(summary.join('\n'));
  }

  lbt.addManagerButton({
    className: CLASS,
    icon: lbt.icons.microscope,
    title: t('analyseRoundTitle'),
    disabled: () => running,
    onClick: analyse,
  });
})();
