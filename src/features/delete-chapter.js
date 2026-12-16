// Feature: "Delete chapter" icon button on each chapter of the study list.

(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const { t, icons } = lbt;

  const CLASS = 'lbt-delete-chapter';

  lbt.addChapterButton(CLASS, ($row) =>
    lbt.chapterActButton(CLASS, icons.trash, t('deleteChapterTitle'), async () => {
      const chapterId = $row.attr('data-id');
      if (!chapterId) return;

      const ok = await lbt.confirmDialog(
        lbt.chapterMessage(t('deleteChapterConfirm'), lbt.chapterLabel($row), t('deleteChapterWarning')),
        { ok: t('deleteChapterOk'), danger: true },
      );
      if (!ok) return;

      // Same socket message the "Delete chapter" button of the edit form sends.
      if (!lbt.sendToStudy('deleteChapter', chapterId)) await lbt.alert(t('socketError'));
    }),
  );
})();
