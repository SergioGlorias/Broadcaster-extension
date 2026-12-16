// Feature: "Reset round" icon button in the Broadcast manager header.

(() => {
  'use strict';

  const { t, icons, confirm, onDomChange } = window.__lbt;

  const BUTTON_CLASS = 'lbt-reset-round';
  const ROUND_ID_RE = /\/broadcast\/round\/(\w{8})\/edit/;

  /** Finds the round id from the gear (edit) link inside the Broadcast manager. */
  function findRoundId(panel) {
    const link = panel.querySelector('a[href*="/broadcast/round/"][href$="/edit"]');
    const match = link?.getAttribute('href')?.match(ROUND_ID_RE);
    return match ? match[1] : null;
  }

  /**
   * Submits a regular POST form, exactly like "Reset this round" on the round
   * edit page. A real form submission carries the page's Origin, which is what
   * Lichess checks for CSRF protection. Lichess then redirects to the round.
   */
  function resetRound(roundId) {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = `/broadcast/round/${roundId}/reset`;
    form.hidden = true;
    document.body.appendChild(form);
    form.submit();
  }

  function createButton(roundId) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BUTTON_CLASS;
    btn.dataset.roundId = roundId;
    btn.dataset.icon = icons.reload;
    btn.title = t('resetTitle');
    btn.setAttribute('aria-label', t('resetTitle'));
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (btn.disabled) return;
      btn.disabled = true;
      const ok = await confirm(t('resetConfirm'), t('resetOk'), t('cancel'));
      if (!ok) {
        btn.disabled = false;
        return;
      }
      btn.classList.add('lbt-busy');
      resetRound(roundId);
    });
    return btn;
  }

  onDomChange(() => {
    const panel = document.querySelector('.relay-admin');
    if (!panel) return;

    const roundId = findRoundId(panel);
    if (!roundId) return;

    const existing = panel.querySelector(`.${BUTTON_CLASS}`);
    if (existing) {
      // Round changed without a full page reload: replace the button.
      if (existing.dataset.roundId === roundId) return;
      existing.remove();
    }

    // Place it right before the gear (edit) link so both sit together on the right.
    const btn = createButton(roundId);
    const gear = panel.querySelector('h2 a[href$="/edit"]');
    if (gear) gear.before(btn);
    else (panel.querySelector('h2') ?? panel).appendChild(btn);
  });
})();
