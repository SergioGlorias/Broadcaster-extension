// Feature: "Delete chapter" icon button on each chapter of the study list.

(() => {
  'use strict';

  const { t, icons, escapeHtml, confirmHtml, alert, sendToStudy, onDomChange } = window.__lbt;

  const BUTTON_CLASS = 'lbt-delete-chapter';

  function chapterLabel(row) {
    const num = row.querySelector(':scope > span')?.textContent.trim();
    const name = row.querySelector(':scope > h3')?.textContent.trim() || '?';
    return num ? `${num}. ${name}` : name;
  }

  function createButton(row) {
    const btn = document.createElement('button');
    btn.type = 'button';
    // "act" reuses Lichess's styling of the chapter gear button.
    btn.className = `act ${BUTTON_CLASS}`;
    btn.dataset.icon = icons.trash;
    btn.title = t('deleteChapterTitle');
    btn.setAttribute('aria-label', t('deleteChapterTitle'));
    btn.addEventListener('click', async (e) => {
      // The chapter row is itself a button: don't open the chapter.
      e.preventDefault();
      e.stopPropagation();
      btn.blur();

      const chapterId = row.dataset.id;
      if (!chapterId) return;
      const label = chapterLabel(row);

      const question = escapeHtml(t('deleteChapterConfirm')).replace(
        '{chapter}',
        `<strong class="lbt-chapter-name">${escapeHtml(label)}</strong>`,
      );
      const ok = await confirmHtml(`${question}<br><br>${escapeHtml(t('deleteChapterWarning'))}`, {
        ok: t('deleteChapterOk'),
        cancel: t('cancel'),
        danger: true,
        plainText: `${t('deleteChapterConfirm').replace('{chapter}', `"${label}"`)}\n\n${t('deleteChapterWarning')}`,
      });
      if (!ok) return;

      // Same socket message the "Delete chapter" button of the edit form sends.
      if (!sendToStudy('deleteChapter', chapterId)) await alert(t('socketError'));
    });
    return btn;
  }

  onDomChange(() => {
    // Only rows with the gear (.act) are editable by this user (contributors).
    const rows = document.querySelectorAll('.study__chapters .study-list > button[data-id]');
    for (const row of rows) {
      if (row.querySelector(`:scope > .${BUTTON_CLASS}`)) continue;
      const gear = row.querySelector(':scope > .act');
      if (!gear) continue;
      gear.before(createButton(row));
    }
  });
})();
