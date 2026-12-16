// Feature: "Reset round" icon button in the Broadcast manager header.

(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { $, t, icons } = lbt;

  const CLASS = 'lbt-reset-round';
  const ROUND_ID_RE = /\/broadcast\/round\/(\w{8})\/edit/;

  /**
   * Submits a regular POST form, exactly like "Reset this round" on the round
   * edit page. A real form submission carries the page's Origin, which is what
   * Lichess checks for CSRF protection. Lichess then redirects to the round.
   */
  function resetRound(roundId) {
    const $form = $('form').attr('method', 'POST').attr('hidden', true).attr('action', `/broadcast/round/${roundId}/reset`);
    $('body').append($form);
    $form[0].submit();
  }

  function createButton(roundId) {
    const $btn = $('<button type="button">')
      .addClass(CLASS)
      .attr({ 'data-round-id': roundId, 'data-icon': icons.reload, title: t('resetTitle'), 'aria-label': t('resetTitle') });
    $btn.on('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if ($btn.prop('disabled')) return;
      $btn.prop('disabled', true);
      const ok = await lbt.confirm(t('resetConfirm'), t('resetOk'), t('cancel'));
      if (!ok) return $btn.prop('disabled', false);
      $btn.addClass('lbt-busy');
      resetRound(roundId);
    });
    return $btn;
  }

  lbt.onDomChange(() => {
    const $panel = $('.relay-admin').first();
    if (!$panel.length) return;

    // The round id comes from the gear (edit) link of the Broadcast manager.
    const $gear = $panel.find('h2 a[href*="/broadcast/round/"][href$="/edit"]').first();
    const roundId = $gear.attr('href')?.match(ROUND_ID_RE)?.[1];
    if (!roundId) return;

    const $existing = $panel.find(`.${CLASS}`);
    if ($existing.length) {
      // Round changed without a full page reload: replace the button.
      if ($existing.attr('data-round-id') === roundId) return;
      $existing.remove();
    }

    // Right before the gear, so both sit together on the right.
    $gear.before(createButton(roundId));
  });
})();
