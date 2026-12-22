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
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const { study } = await response.json();
    if (study.id !== roundId || (chapterId && study.chapter.id !== chapterId))
      throw new Error('Unexpected study or chapter');
    return study;
  }

  async function analyse(roundId) {
    if (running || roundId !== lbt.roundId()) return;
    running = true;
    const buttons = () => $('.' + CLASS);
    buttons().prop('disabled', true);
    let sent = 0;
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
        if (!/^\w{8}$/.test(id)) throw new Error('Invalid chapter ID');
        const { chapter } = await loadStudy(roundId, id);
        if (roundId !== lbt.roundId()) return;
        // A pending evaluation also has serverEval. Recheck the live PGN result.
        const result = chapter.tags.find(([name]) => name.toLowerCase() === 'result')?.[1];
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
    if (roundId === lbt.roundId())
      await lbt.alert(t('analyseRoundDone') + ': ' + sent + (error ? '\n' + error : ''));
  }

  lbt.onDomChange(() => {
    const $gear = lbt.roundGear();
    const roundId = lbt.roundId($gear);
    if (!roundId || $gear.parent().children('.' + CLASS).length) return;
    const title = t('analyseRoundTitle');
    const $button = $('<button type="button">')
      .addClass(CLASS)
      .attr({ 'data-icon': lbt.icons.microscope, title, 'aria-label': title })
      .prop('disabled', running)
      .on('click', e => {
        e.preventDefault();
        e.stopPropagation();
        const current = lbt.roundId();
        if (current) analyse(current);
      });
    const $reset = $gear.parent().children('.lbt-reset-round');
    ($reset.length ? $reset : $gear).before($button);
  });
})();
