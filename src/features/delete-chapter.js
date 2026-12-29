// Feature: "Delete chapter" icon button on each chapter of the study list.

(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { t, icons } = lbt;

  const CLASS = 'lbt-delete-chapter';

  lbt.addChapterButton({
    className: CLASS,
    icon: icons.trash,
    title: t('deleteChapterTitle'),
    async onClick($row) {
      const roundId = lbt.roundId();
      const chapterId = $row.attr('data-id');
      if (!chapterId) return;

      const ok = await lbt.confirmDialog(
        lbt.chapterMessage(t('deleteChapterConfirm'), lbt.chapterLabel($row), t('deleteChapterWarning')),
        { ok: t('deleteChapterOk'), danger: true },
      );
      if (!ok || roundId !== lbt.roundId() || !$row[0].isConnected || chapterId !== $row.attr('data-id')) return;

      // Same socket message the "Delete chapter" button of the edit form sends.
      if (!lbt.sendToStudy('deleteChapter', chapterId)) await lbt.alert(t('socketError'));
    },
  });
})();
