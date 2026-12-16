// Feature: "Clear / clear and re-analyse" icon button on each chapter of the
// study list.
//
// Sometimes the automatic broadcast analysis starts at the wrong time and ends
// up incomplete. This runs, in order, the same socket actions as the Lichess UI:
//   1. clearAnnotations — removes comments/glyphs AND the current server
//      analysis (without this, Lichess refuses a new analysis request)
//   2. clearVariations  — removes side lines, keeps the main line
//   3. requestAnalysis  — asks for a new computer analysis
// Each step waits for the server's confirmation before the next one is sent.
//
// The button has two modes, following the chapter's result (<res>):
//   - game in progress ("*" or no result): LineGraph icon, steps 1–2 only
//   - game finished:                        Microscope icon, steps 1–3

(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { t, icons } = lbt;

  const CLASS = 'lbt-reanalyse-chapter';

  const MODES = {
    ongoing: {
      icon: icons.lineGraph,
      title: 'clearTitle',
      confirm: 'clearConfirm',
      steps: 'clearSteps',
      ok: 'clearOk',
      analyse: false,
    },
    finished: {
      icon: icons.microscope,
      title: 'reanalyseTitle',
      confirm: 'reanalyseConfirm',
      steps: 'reanalyseSteps',
      ok: 'reanalyseOk',
      analyse: true,
    },
  };

  /** Game still running: <res> shows "*" (or there is no result at all). */
  const isOngoing = ($row) => {
    const res = lbt.chapterResult($row);
    return !res || res === '*';
  };
  const modeOf = ($row) => (isOngoing($row) ? 'ongoing' : 'finished');

  /** Updates icon and tooltip to the chapter's current mode. */
  function refreshState($btn, $row) {
    if ($btn.hasClass('lbt-busy')) return;
    const mode = modeOf($row);
    if ($btn.attr('data-mode') === mode) return;
    const title = t(MODES[mode].title);
    $btn.attr({ 'data-mode': mode, 'data-icon': MODES[mode].icon, title, 'aria-label': title });
  }

  async function run(chapterId, analyse) {
    const steps = [
      { msg: 'clearAnnotations', label: t('stepClearAnnotations'), confirm: true },
      { msg: 'clearVariations', label: t('stepClearVariations'), confirm: true },
    ];
    // No study reload follows an analysis request: just send it.
    if (analyse) steps.push({ msg: 'requestAnalysis', confirm: false });

    for (const step of steps) {
      const ok = step.confirm
        ? await lbt.sendToStudyAndWait(step.msg, chapterId)
        : lbt.sendToStudy(step.msg, chapterId);
      if (!ok) {
        await lbt.alert(step.label ? t('reanalyseFailed').replace('{step}', step.label) : t('socketError'));
        return false;
      }
    }
    return true;
  }

  lbt.addChapterButton(CLASS, ($row) => {
    const $btn = lbt.chapterActButton(CLASS, MODES.finished.icon, t(MODES.finished.title), async () => {
      const chapterId = $row.attr('data-id');
      if (!chapterId || $btn.hasClass('lbt-busy')) return;

      // Re-check now: the result may have changed since the last render.
      refreshState($btn, $row);
      const mode = MODES[modeOf($row)];

      const ok = await lbt.confirmDialog(lbt.chapterMessage(t(mode.confirm), lbt.chapterLabel($row), t(mode.steps)), {
        ok: t(mode.ok),
        danger: true,
      });
      if (!ok) return;

      // Only analyse if the user confirmed it AND the game is still finished
      // (it may have been reopened while the dialog was open).
      const analyse = mode.analyse && !isOngoing($row);

      $btn.addClass('lbt-busy').attr('aria-busy', 'true');
      try {
        await run(chapterId, analyse);
      } finally {
        $btn.removeClass('lbt-busy').removeAttr('aria-busy');
        refreshState($btn, $row);
      }
    });
    refreshState($btn, $row);
    return $btn;
  });

  // Keep every button in sync with its chapter's result ("*" -> "1-0", ...).
  lbt.onDomChange(() => lbt.eachChapterButton(CLASS, refreshState));
})();
