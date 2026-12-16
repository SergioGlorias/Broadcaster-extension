// Feature: "Delete chapter" icon button on each chapter of the study list.

(() => {
  'use strict';

  const lbt = window.__lbt;
  const { t, icons, escapeHtml } = lbt;

  lbt.addChapterButton('lbt-delete-chapter', (row) =>
    lbt.chapterActButton('lbt-delete-chapter', icons.trash, t('deleteChapterTitle'), async () => {
      const chapterId = row.dataset.id;
      if (!chapterId) return;
      const label = lbt.chapterLabel(row);

      const ok = await lbt.confirmHtml(
        `${lbt.chapterQuestionHtml(t('deleteChapterConfirm'), row)}<br><br>${escapeHtml(t('deleteChapterWarning'))}`,
        {
          ok: t('deleteChapterOk'),
          danger: true,
          plainText: `${t('deleteChapterConfirm').replace('{chapter}', `"${label}"`)}\n\n${t('deleteChapterWarning')}`,
        },
      );
      if (!ok) return;

      // Same socket message the "Delete chapter" button of the edit form sends.
      if (!lbt.sendToStudy('deleteChapter', chapterId)) await lbt.alert(t('socketError'));
    }),
  );
})();
