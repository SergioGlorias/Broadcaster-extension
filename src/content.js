// Lichess Broadcaster Tools — content script
// Runs in the page's MAIN world so it can use Lichess's own UI helpers
// (window.lichess.dialog.*). Adds a quick "Reset round" icon button to the
// Broadcast manager panel.

(() => {
  'use strict';

  // ---- i18n -----------------------------------------------------------------
  // chrome.i18n is not available in the MAIN world, so follow the language the
  // user chose on Lichess (<html lang="...">).
  const MESSAGES = {
    en: {
      resetTitle: 'Reset round',
      resetConfirm:
        'Reset this round?\nAll games will be deleted and the sync will start again from the source.',
      resetOk: 'Reset',
      cancel: 'Cancel',
    },
    pt: {
      resetTitle: 'Reiniciar ronda',
      resetConfirm:
        'Reiniciar esta ronda?\nTodos os jogos serão apagados e a sincronização recomeça a partir da fonte.',
      resetOk: 'Reiniciar',
      cancel: 'Cancelar',
    },
  };
  const lang = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  const t = (key) => (MESSAGES[lang] ?? MESSAGES.en)[key] ?? MESSAGES.en[key];

  // ---- Lichess helpers -------------------------------------------------------
  const ICON_RELOAD = ''; // "Reload" — https://lichess.org/assets/oops/font.html

  /** Lichess's own confirm dialog, falling back to the native one. */
  async function confirmDialog(msg, ok, cancel) {
    const dialog = window.lichess?.dialog;
    if (dialog?.confirm) return dialog.confirm(msg, ok, cancel);
    return window.confirm(msg);
  }

  // ---- Feature: reset round ------------------------------------------------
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
    btn.dataset.icon = ICON_RELOAD;
    btn.title = t('resetTitle');
    btn.setAttribute('aria-label', t('resetTitle'));
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (btn.disabled) return;
      btn.disabled = true;
      const ok = await confirmDialog(t('resetConfirm'), t('resetOk'), t('cancel'));
      if (!ok) {
        btn.disabled = false;
        return;
      }
      btn.classList.add('lbt-busy');
      resetRound(roundId);
    });
    return btn;
  }

  /** Injects (or refreshes) the button in the Broadcast manager header. */
  function inject() {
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
  }

  // Lichess re-renders the panel dynamically (snabbdom), so keep watching.
  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      inject();
    });
  }).observe(document.body, { childList: true, subtree: true });
  inject();
})();
