// Serialize study reads from the summary and batch analysis in this tab.
(() => {
  'use strict';

  const lbt = window.__lbt;
  if (!lbt?.$) return;
  const GAP_MS = 1000;
  const PREVIEW_MS = 10000;
  let round, preview;
  const analyses = new Map();
  let revision = 0;
  let checking; // The round scanner processes a single chapter at a time.

  lbt.clearRoundCache = () => {
    revision++;
    preview = undefined;
    checking = undefined;
    analyses.clear();
  };

  lbt.invalidateChapter = id => {
    revision++;
    preview = undefined;
    if (checking === id) checking = undefined;
    analyses.delete(id);
  };

  function selectRound(id) {
    if (round === id) return;
    lbt.clearRoundCache();
    round = id;
  }

  // Scope cached reads to the active round, including in-page navigation.
  selectRound(lbt.roundId());
  lbt.events.on('round.change', ({ id }) => selectRound(id));
  lbt.events.on('round.reset', lbt.clearRoundCache);
  for (const name of ['chapter.action', 'chapter.result', 'chapter.add', 'chapter.remove'])
    lbt.events.on(name, ({ id }) => lbt.invalidateChapter(id));

  function signature(c) {
    return JSON.stringify([c.name, c.status, c.lastMove, c.fen]);
  }

  // Store only the derived assessment. Never retain move trees or use a
  // cached assessment to decide whether to send a request to the server.
  lbt.readAssessment = async (roundId, chapter, inspect, force) => {
    if (roundId !== lbt.roundId()) return null;
    selectRound(roundId);
    const { id } = chapter;
    const key = signature(chapter);
    const hit = analyses.get(id);
    if (!force && hit?.key === key && hit.expires > Date.now()) return hit.value;
    analyses.delete(id);
    checking = id;
    const study = await lbt.loadStudy(roundId, id);
    if (!study || checking !== id || roundId !== lbt.roundId()) return null;
    checking = undefined;
    const value = inspect(study);
    if (value && value.state !== 'reopened' && !value.state.startsWith('unknown')) {
      const ttl = value.state === 'matched' ? 300000 : 30000;
      analyses.set(id, { key, value, expires: Date.now() + ttl });
    }
    return value;
  };

  // Share an outstanding preview with the summary or the ongoing list.
  // Never reuse it for a forced refresh or across an invalidation.
  let pendingPreview;
  let queue = Promise.resolve();
  let nextRead = 0;
  let blockedUntil = 0;

  lbt.retrySeconds = () => Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000));

  lbt.loadStudy = (roundId, chapterId, fresh = false) => {
    if (!chapterId && !fresh && roundId === lbt.roundId()) {
      if (pendingPreview?.id === roundId && pendingPreview.version === revision) return pendingPreview.read;
      if (!lbt.retrySeconds() && preview?.id === roundId && Date.now() - preview.fetchedAt < PREVIEW_MS)
        return Promise.resolve(preview);
    }
    const read = queue.then(async () => {
      if (lbt.retrySeconds()) throw new Error('HTTP 429');
      if (roundId !== lbt.roundId()) return null;
      selectRound(roundId);
      const delay = nextRead - Date.now();
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      if (roundId !== lbt.roundId()) return null;

      const version = revision;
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
        if (roundId !== lbt.roundId()) return null;
        if (chapterId) return { ...study, treeParts: analysis?.treeParts };
        const data = { id: roundId, chapters: study.chapters, fetchedAt: Date.now() };
        if (version === revision) {
          const keys = new Map(data.chapters.map(c => [c.id, signature(c)]));
          for (const [id, entry] of analyses)
            if (entry.key !== keys.get(id) || entry.expires <= Date.now()) analyses.delete(id);
          preview = data;
        }
        return data;
      } finally {
        nextRead = Date.now() + GAP_MS;
      }
    });
    // Report errors to the caller without blocking future reads.
    if (!chapterId) pendingPreview = { id: roundId, version: revision, read };
    const release = () => {
      if (pendingPreview?.read === read) pendingPreview = undefined;
    };
    queue = read.then(release, release);
    return read;
  };
})();
