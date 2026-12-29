// Count all chapter rows, including those hidden by CSS.
(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { $, t } = lbt;
  const labels = t('roundSummary').split(' · ');
  let round, nextCheck = 0, cached;

  function counts(results, firstName) {
    // Match Lichess's StudyChapters.looksNew() for an empty round.
    if (results.length === 1 && firstName === 'Chapter 1') return [0, 0, 0];
    const finished = results.filter(result => result && result !== '*').length;
    return [results.length, finished, results.length - finished];
  }

  // Pinned games and ordinary games share one list. Each link represents
  // one board, even when both players have a score.
  function publicCounts(id) {
    const games = document.querySelectorAll('.relay-games > a.relay-game[href*="/' + id + '/"]');
    if (!games.length) return;
    let finished = 0;
    for (const game of games) {
      if (game.querySelector('.relay-game__player > :is(good, bad, status)')) finished++;
      // With results hidden, Lichess omits both scores and clock wrappers.
      else if (!game.querySelector('.relay-game__player > span:not(.mini-game__user)')) return;
    }
    return [games.length, finished, games.length - finished];
  }

  // Fetch previews only when neither list provides reliable counts.
  async function loadPreviews(id, check) {
    try {
      const response = await fetch('/study/' + id + '?chapters=1', {
        headers: { Accept: 'application/web.lichess+json', 'X-Requested-With': 'XMLHttpRequest' },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const { study } = await response.json();
      if (study.id !== id || !Array.isArray(study.chapters)) throw new Error('Unexpected study');
      if (id !== lbt.roundId() || check !== nextCheck) return;
      cached = counts(study.chapters.map(c => c.status), study.chapters[0]?.name);
      refresh();
    } catch (error) {
      if (id !== lbt.roundId() || check !== nextCheck) return;
      cached = undefined;
      refresh();
      console.warn('[Lichess Broadcaster Tools] Round summary unavailable', error);
    }
  }

  function refresh() {
    const $gear = lbt.roundGear();
    const id = lbt.roundId($gear);
    if (!id) return;
    if (round !== id) {
      round = id;
      nextCheck = 0;
      cached = undefined;
    }
    const $header = $gear.parent();
    let $summary = $header.siblings('.lbt-round-summary');
    if (!$summary.length) {
      $summary = $('<div class="lbt-manager lbt-round-summary" role="status">');
      for (const label of labels) $summary.append($('<span>').text(' ' + label).prepend($('<strong>').text('–')));
      $header.after($summary);
    }

    const $list = $('.study__chapters .study-list').first();
    const $rows = $list.children('button[data-id]');
    const publicSummary = !$rows.length && publicCounts(id);
    if (publicSummary) {
      cached = publicSummary;
      nextCheck = 0;
    } else if ($rows.length) {
      const results = [];
      $rows.each((_, row) => results.push(lbt.chapterResult($(row))));
      cached = counts(results, $rows.length === 1 ? $rows.children('h3').text().trim() : undefined);
      nextCheck = 0;
    } else if (!document.hidden && Date.now() >= nextCheck) {
      nextCheck = Date.now() + 60000;
      loadPreviews(id, nextCheck);
    }
    $summary.find('strong').each((i, el) => {
      const value = String(cached?.[i] ?? '–');
      if (el.textContent !== value) el.textContent = value;
    });
  }

  lbt.onDomChange('.relay-admin, .study__side, .study__chapters, .relay-games', refresh);
  document.addEventListener('visibilitychange', refresh);
  setInterval(() => {
    if (!document.hidden && nextCheck && Date.now() >= nextCheck) refresh();
  }, 10000);
})();
