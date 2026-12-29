// Feature: "Clear / clear and re-analyse" icon button on each chapter of the
// study list.
//
// Sometimes the automatic broadcast analysis starts at the wrong time and ends
// up incomplete. This runs, in order, the same socket actions as the Lichess UI:
//   1. clearAnnotations — removes comments/glyphs AND the current server
//      analysis (without this, Lichess refuses a new analysis request)
//   2. clearVariations  — removes side lines, keeps the main line
//   3. requestAnalysis  — asks for a new computer analysis
// They are sent in order through lichess.pubsub ("socket.send").
//
// The button has two modes, following the chapter's result (<res>):
//   - game in progress ("*" or no result): LineGraph icon, steps 1–2 only
//   - game finished:                        Microscope icon, steps 1–3
//     (Shift+click: steps 1–2 only, no analysis request)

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
    // Shift+click on a finished game: clear only, no analysis request.
    // While Shift is held, finished games show this icon to signal the mode.
    clearOnly: {
      icon: icons.lineGraph,
      title: 'clearShiftTitle',
      confirm: 'clearConfirm',
      steps: 'clearShiftSteps',
      ok: 'clearOk',
      analyse: false,
    },
  };

  /** Game still running: <res> shows "*" (or there is no result at all). */
  const modeFor = result => !result || result === '*' ? 'ongoing' : 'finished';
  const modeOf = $row => modeFor(lbt.chapterResult($row));
  let shiftDown = false;

  function refreshState($btn, $row, result = lbt.chapterResult($row)) {
    const current = modeFor(result);
    const mode = current === 'finished' && shiftDown ? 'clearOnly' : current;
    if ($btn.attr('data-mode') === mode) return;
    const title = t(MODES[mode].title);
    $btn.attr({ 'data-mode': mode, 'data-icon': MODES[mode].icon, title, 'aria-label': title });
  }

  /**
   * Sends the steps in order. No need to wait between them: Lichess runs every
   * change of a study through one queue per study (StudySequencer), in the
   * order the messages arrive, so the analysis request is only handled after
   * the chapter has been cleared.
   */
  function run(chapterId, analyse) {
    const steps = ['clearAnnotations', 'clearVariations'];
    if (analyse) steps.push('requestAnalysis');
    return steps.every((msg) => lbt.sendToStudy(msg, chapterId));
  }

  lbt.addChapterButton({
    className: CLASS,
    icon: MODES.finished.icon,
    title: t(MODES.finished.title),
    update: refreshState,
    async onClick($row, $btn, e) {
      const roundId = lbt.roundId();
      const chapterId = $row.attr('data-id');
      if (!chapterId) return;

      // Re-check now: the result may have changed since the last render.
      refreshState($btn, $row);
      const current = modeOf($row);
      // Shift only matters on finished games (ongoing ones are never analysed).
      const mode = MODES[e.shiftKey && current === 'finished' ? 'clearOnly' : current];

      const ok = await lbt.confirmDialog(lbt.chapterMessage(t(mode.confirm), lbt.chapterLabel($row), t(mode.steps)), {
        ok: t(mode.ok),
        danger: true,
      });
      if (!ok || roundId !== lbt.roundId() || !$row[0].isConnected || chapterId !== $row.attr('data-id')) return;

      // Only analyse if the user confirmed it AND the game is still finished
      // (it may have been reopened while the dialog was open).
      const analyse = mode.analyse && modeOf($row) === 'finished';

      if (!run(chapterId, analyse)) await lbt.alert(t('socketError'));
    },
  });

  const refreshAll = () => lbt.eachChapterButton(CLASS, refreshState);

  // Follow the Shift key to swap icons live.
  const setShift = (down) => {
    if (down === shiftDown) return;
    shiftDown = down;
    if (!document.hidden) refreshAll();
  };
  lbt.events.on('page.visibility', visible => {
    if (!visible) shiftDown = false;
  });
  window.addEventListener('keydown', (e) => e.key === 'Shift' && setShift(true), true);
  window.addEventListener('keyup', (e) => e.key === 'Shift' && setShift(false), true);
  // Shift pressed/released while the page had no focus: resync from the mouse.
  window.addEventListener('mousemove', (e) => setShift(e.shiftKey), { capture: true, passive: true });
  window.addEventListener('blur', () => setShift(false));
})();
