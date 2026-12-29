// Feature: "Reset round" icon button in the Broadcast manager header.

(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { $, t, icons } = lbt;

  const CLASS = 'lbt-reset-round';

  /**
   * Submits a regular POST form, exactly like "Reset this round" on the round
   * edit page. A real form submission carries the page's Origin, which is what
   * Lichess checks for CSRF protection. Lichess then redirects to the round.
   */
  function resetRound(roundId) {
    const $form = $('<form>').attr('method', 'POST').attr('hidden', true).attr('action', `/broadcast/round/${roundId}/reset`);
    $('body').append($form);
    $form[0].submit();
  }

  lbt.addManagerButton({
    className: CLASS,
    icon: icons.reload,
    title: t('resetTitle'),
    async onClick(roundId, $btn) {
      $btn.prop('disabled', true);
      const ok = await lbt.confirm(t('resetConfirm'), t('resetOk'), t('cancel'));
      if (!ok || roundId !== lbt.roundId()) return $btn.prop('disabled', false);
      $btn.addClass('lbt-busy');
      lbt.events.emit('round.reset', { id: roundId });
      resetRound(roundId);
    },
  });
})();
