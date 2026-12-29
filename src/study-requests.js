// Serialize study reads from the summary and batch analysis in this tab.
(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const GAP_MS = 1000;
  let queue = Promise.resolve();
  let nextRead = 0;
  let blockedUntil = 0;

  lbt.retrySeconds = () => Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000));

  lbt.loadStudy = (roundId, chapterId) => {
    const read = queue.then(async () => {
      if (lbt.retrySeconds()) throw new Error('HTTP 429');
      const delay = nextRead - Date.now();
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      if (roundId !== lbt.roundId()) return null;

      const path = chapterId ? '/' + chapterId : '?chapters=1';
      try {
        const response = await fetch('/study/' + roundId + path, {
          headers: { Accept: 'application/web.lichess+json', 'X-Requested-With': 'XMLHttpRequest' },
          cache: 'no-store',
          signal: AbortSignal.timeout(15000),
        });
        if (response.status === 429) {
          const value = response.headers.get('Retry-After');
          const until = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value);
          blockedUntil = Math.max(Date.now() + 60000, until || 0);
        }
        if (chapterId && [404, 410].includes(response.status)) return null;
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const { study, analysis } = await response.json();
        if (study.id !== roundId || (chapterId ? study.chapter?.id !== chapterId : !Array.isArray(study.chapters)))
          throw new Error('Unexpected study or chapter');
        return chapterId ? { ...study, treeParts: analysis?.treeParts } : study;
      } finally {
        nextRead = Date.now() + GAP_MS;
      }
    });
    // Report errors to the caller without blocking future reads.
    queue = read.catch(() => {});
    return read;
  };
})();
