// Inline progress and results for the two round actions.
(() => {
  'use strict';
  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { $, t } = lbt;
  let panel, owner, timer, deferred;

  function close() {
    clearInterval(timer);
    panel?.remove();
    panel = undefined;
  }

  function mount() {
    if (!panel) return;
    const id = lbt.roundId();
    if (!id) return;
    if (owner !== id) return close();
    if (!panel[0].isConnected) $('.relay-admin .lbt-round-summary').first().after(panel);
  }
  lbt.onRender('manager.render', mount);

  function open(id) {
    close();
    owner = id;
    panel = $('<section class="lbt-manager lbt-report">');
    mount();
  }

  lbt.events.on('page.visibility', visible => {
    clearInterval(timer);
    if (!visible) return;
    const render = deferred;
    deferred = undefined;
    if (render && render.id === lbt.roundId()) render.draw();
    else if (panel?.find('.lbt-warning').length) countdown();
  });

  function countdown() {
    const warning = panel.find('.lbt-warning');
    const tick = () => {
      const seconds = lbt.retrySeconds();
      warning.text(seconds ? t('rateLimited').replace('{seconds}', seconds) : t('retryReady'));
      if (!seconds) clearInterval(timer);
    };
    timer = setInterval(tick, 1000);
    tick();
  }

  lbt.roundProgress = (id, label, current, total) => {
    if (document.hidden) {
      deferred = { id, draw: () => lbt.roundProgress(id, label, current, total) };
      return;
    }
    if (!total || owner !== id || !panel?.find('progress').length) {
      open(id);
      panel.append($('<div role="status">'), $('<progress>').attr('aria-label', label));
    }
    const progress = panel.find('progress');
    panel.find('div').text(total ? label + ' ' + current + '/' + total : label);
    if (total) progress.attr({ max: total, value: current });
  };

  function boardLink(roundId, item) {
    const row = '.study__chapters .study-list > button[data-id="' + item.id + '"]';
    const game = '.relay-games > a.relay-game[href$="/' + roundId + '/' + item.id + '"]';
    const href = $(game).first().attr('href') || '/study/' + roundId + '/' + item.id;
    return $('<a>').attr('href', href).text(item.label).on('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || roundId !== lbt.roundId()) return;
      const target = document.querySelector(row) || document.querySelector(game);
      if (target) {
        e.preventDefault();
        target.click();
      }
    });
  }

  lbt.roundReport = (id, lines, items, limited) => {
    if (document.hidden) {
      deferred = { id, draw: () => lbt.roundReport(id, lines, items, limited) };
      return;
    }
    if (limited && !lines.length && owner === id && panel?.find('.lbt-warning').length) return;
    open(id);
    panel.append($('<button type="button" class="lbt-close">').text('×')
      .attr('aria-label', t('closeReport')).on('click', close));
    panel.append($('<div role="status">').text(lines.join('\n')));
    if (limited) {
      panel.append($('<div class="lbt-warning">'));
      countdown();
    }
    if (!items.length) return;
    const list = $('<div class="lbt-report-list">');
    for (const item of items) {
      const entry = $('<div>').append(boardLink(id, item), $('<small>').text(item.reason));
      list.append(entry);
    }
    panel.append(list);
  };
})();
