// Count all chapter rows, including those hidden by CSS.
(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { $, t } = lbt;
  const labels = t('roundSummary').split(' · ');
  let round, nextCheck = 0, cached;

  // Chapter rows have an exact score. The public view only tells us
  // whether the game has finished. Keep the two representations comparable.
  let boards, source;
  const finished = result => typeof result === 'boolean' ? result : !!result && result !== '*';

  function publicState(game) {
    if (game.querySelector('.relay-game__player > :is(good, bad, status)')) return true;
    if (game.querySelector('.relay-game__player > span:not(.mini-game__user)')) return false;
    return undefined;
  }

  function resultChanged(id, previous, result) {
    if (finished(previous) !== finished(result) ||
        (typeof previous === 'string' && typeof result === 'string' && previous !== result))
      lbt.events.emit('chapter.result', { roundId: round, id, previous, result });
  }

  // Compare by chapter ID, not position. Reordering or redrawing a list
  // should not look like deletion followed by creation.
  function reconcile(next) {
    if (boards) {
      for (const id of boards.keys())
        if (!next.has(id)) lbt.events.emit('chapter.remove', { roundId: round, id });
      for (const [id, result] of next) {
        if (!boards.has(id)) lbt.events.emit('chapter.add', { roundId: round, id, result });
        else resultChanged(id, boards.get(id), result);
      }
    }
    boards = next;
    let done = 0;
    for (const result of boards.values()) if (finished(result)) done++;
    cached = [boards.size, done, boards.size - done];
  }

  function updateRows(changes) {
    if (!source || !changes) return false;
    for (const [row, result] of changes) {
      const chapter = row.hasAttribute('data-id');
      if (chapter !== (source === 'chapters')) continue;
      const id = chapter ? row.dataset.id : row.getAttribute('href')?.split('/').pop();
      if (chapter && boards.size <= 1) {
        // The lone Chapter 1 placeholder can become a real game in place.
        const placeholder = $(row).children('h3').text().trim() === 'Chapter 1';
        reconcile(placeholder ? new Map() : new Map([[id, result]]));
        continue;
      }
      if (!boards.has(id)) continue;
      const current = chapter ? result : publicState(row);
      if (current === undefined) return false;
      const previous = boards.get(id);
      const delta = Number(finished(current)) - Number(finished(previous));
      cached[1] += delta;
      cached[2] -= delta;
      boards.set(id, current);
      resultChanged(id, previous, current);
    }
    return true;
  }

  function rebuild(id) {
    source = undefined;
    const next = new Map();
    const rows = $('.study__chapters .study-list').first().children('button[data-id]');
    if (rows.length) {
      if (rows.length !== 1 || rows.children('h3').text().trim() !== 'Chapter 1')
        rows.each((_, row) => { next.set(row.dataset.id, lbt.chapterResult($(row))); });
      source = 'chapters';
      reconcile(next);
      return;
    }
    const games = document.querySelectorAll('.relay-games > a.relay-game[href*="/' + id + '/"]');
    if (!games.length) return;
    for (const game of games) {
      const state = publicState(game);
      if (state === undefined) return;
      next.set(game.getAttribute('href').split('/').pop(), state);
    }
    source = 'public';
    reconcile(next);
  }

  // Fetch previews only when neither list provides reliable counts.
  async function loadPreviews(id, check) {
    try {
      const study = await lbt.loadStudy(id);
      if (!study) return;
      if (id !== lbt.roundId() || check !== nextCheck) return;
      const { chapters } = study;
      const empty = chapters.length === 1 && chapters[0].name === 'Chapter 1';
      reconcile(new Map(empty ? [] : chapters.map(c => [c.id, c.status || ''])));
      refresh();
    } catch (error) {
      if (id !== lbt.roundId() || check !== nextCheck) return;
      cached = undefined;
      refresh();
      console.warn('[Lichess Broadcaster Tools] Round summary unavailable', error);
    }
  }

  function refresh(changes) {
    if (document.hidden) return;
    const $gear = lbt.roundGear();
    const id = lbt.roundId($gear);
    if (!id) return;
    if (round !== id) {
      source = undefined;
      boards = undefined;
      round = id;
      nextCheck = 0;
      cached = undefined;
    }
    const $header = $gear.parent();
    let $summary = $header.siblings('.lbt-round-summary');
    if (!$summary.length) {
      $summary = $('<div class="lbt-manager lbt-round-summary" role="status">');
      labels.forEach((label, index) => {
        const $item = index === 2
          ? $('<button type="button" class="lbt-ongoing">').attr('title', t('ongoingTitle'))
              .on('click', () => lbt.showOngoing())
          : $('<span>');
        $summary.append($item.text(' ' + label).prepend($('<strong>').text('–')));
      });
      $header.after($summary);
    }

    if (!updateRows(changes)) rebuild(id);
    if (source) nextCheck = 0;
    else if (!document.hidden && Date.now() >= nextCheck) {
      nextCheck = Date.now() + 60000;
      const seconds = lbt.retrySeconds();
      if (seconds) nextCheck = Date.now() + seconds * 1000;
      else loadPreviews(id, nextCheck);
    }
    $summary.find('strong').each((i, el) => {
      const value = String(cached?.[i] ?? '–');
      if (el.textContent !== value) el.textContent = value;
    });
  }

  lbt.onRender('boards.render', refresh);
  let timer;
  function schedule(visible) {
    clearInterval(timer);
    if (visible) timer = setInterval(() => {
      if (nextCheck && Date.now() >= nextCheck) refresh();
    }, 10000);
  }
  lbt.events.on('page.visibility', schedule);
  schedule(!document.hidden);
})();
