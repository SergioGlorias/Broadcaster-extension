const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

function setup(onLoad = () => {}, confirmed = true, status = 200, headers, decorate = () => undefined) {
  const sent = [], alerts = [], loaded = [];
  let round = 'round001', click, check, previews = 0;
  const reports = [], progress = [];
  const button = {
    prop() { return this; }, text() { return this; },
  };
  const lbt = {
    confirm: async () => confirmed,
    $: () => button, roundId: () => round,
    icons: {}, t: key => key, addManagerButton: options => {
      if (options.className === 'lbt-check-round') check = options.onClick;
      else click = options.onClick;
    },
    roundProgress: (...args) => progress.push(args),
    roundReport: (_, lines, items, limited) => reports.push({ lines: [...lines], items, limited }),
    sendToStudy: (...args) => sent.push(args), alert: msg => alerts.push(msg),
  };
  const chapters = ['1-0', '*', '0-1', '½-½', '1-0', undefined, '0-1']
    .map((status, i) => ({ id: 'chapter' + i, status }));
  async function fetch(url) {
    if (url === '/study/' + round + '?chapters=1') {
      previews++;
      return Response.json({ study: { id: round, chapters } });
    }
    const id = url.split('/').pop();
    loaded.push(id);
    if (id === 'chapter2' && status !== 200) return new Response(null, { status, headers });
    const chapter = { id, tags: [['Result', id === 'chapter4' ? '*' : '1-0']] };
    if (['chapter2', 'chapter3'].includes(id)) chapter.serverEval = { done: id === 'chapter2' };
    const response = Response.json({ study: { id: round, chapter }, analysis: decorate(chapter) });
    onLoad(() => { round = 'round002'; });
    return response;
  }
  let now = 100000;
  const delays = [];
  const context = {
    window: { __lbt: lbt }, fetch, AbortSignal,
    Date: class extends Date { static now() { return now; } },
    setTimeout(resolve, ms) { delays.push(ms); now += ms; resolve(); },
  };
  for (const file of ['events', 'study-requests', 'features/analyse-round'])
    runInNewContext(readFileSync('src/' + file + '.js', 'utf8'), context);
  return { sent, alerts, reports, progress, loaded, delays, lbt, chapters,
    requests: () => previews + loaded.length,
    advance: ms => { now += ms; },
    switchRound: id => { round = id; lbt.events.emit('round.change', { id }); },
    check: (shiftKey = false) => check(round, null, { shiftKey }), start: () => click(round) };
}

test('skips ongoing, reopened, pending and analysed games and ignores overlapping clicks', async () => {
  const { sent, loaded, alerts, reports, delays, start } = setup();
  start();
  start();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(delays, [1000, 1000, 1000, 1000, 1000]);
  assert.deepEqual(loaded, ['chapter0', 'chapter2', 'chapter3', 'chapter4', 'chapter6']);
  assert.deepEqual(sent, [['requestAnalysis', 'chapter0'], ['requestAnalysis', 'chapter6']]);
  assert.deepEqual(alerts, []);
  assert.deepEqual(reports[0].lines, ['analyseRoundDone: 2', 'alreadyAnalysed: 2']);
});

test('stops if the round changes during a chapter lookup', async () => {
  const { sent, loaded, start } = setup(changeRound => changeRound());
  start();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(loaded, ['chapter0']);
  assert.deepEqual(sent, []);
});

test('cancelling skips analysis and the completion alert', async () => {
  const { sent, loaded, alerts, reports, delays, start } = setup(undefined, false);
  start();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(loaded, []);
  assert.deepEqual(sent, []);
  assert.deepEqual(alerts, []);
});

test('a deleted chapter does not prevent later requests', async () => {
  const { sent, reports, start } = setup(undefined, true, 404);
  await start();
  assert.deepEqual(sent, [['requestAnalysis', 'chapter0'], ['requestAnalysis', 'chapter6']]);
  assert.deepEqual(reports[0].lines, ['analyseRoundDone: 2', 'alreadyAnalysed: 1', 'analyseRoundFailed: 1']);
});

test('rate limiting stops the batch and reports partial progress', async () => {
  const { loaded, reports, start } = setup(undefined, true, 429);
  await start();
  assert.deepEqual(loaded, ['chapter0', 'chapter2']);
  assert.deepEqual(reports[0].lines, ['analysing 1/5', 'analyseRoundDone: 1', 'alreadyAnalysed: 0']);
  assert.equal(reports[0].limited, true);
});

test('summary and batch share the cooldown and respect Retry-After', async () => {
  for (const [headers, expected] of [
    [{}, 60],
    [{ 'Retry-After': '120' }, 120],
    [{ 'Retry-After': new Date(222000).toUTCString() }, 120],
  ]) {
    const { lbt, start, loaded } = setup(undefined, true, 429, headers);
    await start();
    assert.equal(lbt.retrySeconds(), expected);
    await assert.rejects(lbt.loadStudy('round001'), /429/);
    await start();
    assert.deepEqual(loaded, ['chapter0', 'chapter2']);
  }
});

test('read-only scan reports affected boards, skips reopened games and shares the batch lock', async () => {
  const { check, start, reports, progress, alerts, sent, delays } = setup(undefined, false, 200, {}, chapter => {
    chapter.name = 'Game ' + chapter.id;
    if (chapter.id === 'chapter2') chapter.serverEval.path = 'abcd';
    if (chapter.id === 'chapter6') chapter.serverEval = { done: true };
    return { treeParts: Array.from({ length: 5 }, (_, i) => ({ ply: 20 + i, children: [{}] })) };
  });
  await Promise.all([check(), start(), check()]);
  assert.deepEqual(sent, []);
  assert.deepEqual(alerts, []);
  assert.equal(reports.length, 1);
  assert.deepEqual(delays, Array(5).fill(1000));
  assert.deepEqual(reports[0].lines, ['coverage_short: 1', 'coverage_matched: 0', 'coverage_pending: 1',
    'coverage_missing: 1', 'coverage_unknown: 1']);
  assert.deepEqual(Array.from(reports[0].items, item => item.label),
    ['#1 Game chapter0', '#3 Game chapter2', '#7 Game chapter6']);
  assert.match(reports[0].items[1].reason, /2\/4/);
  assert.equal(reports[0].items[2].reason, 'coverage_unknownPath');
  assert.deepEqual(progress.at(-1), ['round001', 'checking', 4, 5]);
});

test('429 preserves scan results and stops reads', async () => {
  const { check, loaded, reports, sent } = setup(undefined, true, 429);
  await check();
  assert.equal(reports[0].limited, true);
  assert.equal(reports[0].items[0].id, 'chapter0');
  assert.deepEqual(loaded, ['chapter0', 'chapter2']);
  assert.deepEqual(sent, []);
});

test('ongoing snapshot uses one preview, keeps board numbers and sorts unknown times last', async () => {
  const { lbt, reports, sent, check } = setup();
  let requests = 0;
  lbt.loadStudy = async (id, chapterId) => {
    requests++;
    assert.equal(chapterId, undefined);
    const chapters = [30, 500, undefined, 900].map((thinkTime, i) => ({
      id: 'chapter' + i, status: i === 1 ? '1-0' : '*', lastMove: 'e2e4', thinkTime,
    }));
    return { chapters };
  };
  await Promise.all([lbt.showOngoing(), lbt.showOngoing(), check()]);
  assert.equal(requests, 1);
  assert.deepEqual(Array.from(reports[0].items, item => item.label), ['#4 chapter3', '#1 chapter0', '#3 chapter2']);
  assert.deepEqual(Array.from(reports[0].items, item => item.reason), ['15 min 0 s', '0 min 30 s', 'noMoveTime']);
  assert.deepEqual(sent, []);
  lbt.loadStudy = async () => ({ chapters: [{ id: 'chapter0', name: 'Chapter 1' }] });
  await lbt.showOngoing();
  assert.deepEqual(reports[1].lines, ['noOngoing']);
});

function finishedRound(size) {
  const ctx = setup(undefined, true, 200, {}, chapter => {
    chapter.serverEval = { done: true, path: 'ab'.repeat(4) };
    return { treeParts: Array.from({ length: 5 }, (_, ply) => ({ ply })) };
  });
  ctx.chapters.length = 0;
  for (let i = 0; i < size; i++)
    ctx.chapters.push({ id: 'game' + String(i).padStart(4, '0'), status: '1-0' });
  return ctx;
}

test('80 boards: repeat scan uses one preview, then only changed boards and Shift refreshes all', async () => {
  const { check, chapters, requests, loaded, reports, sent } = finishedRound(80);
  await check();
  assert.equal(requests(), 81);
  await check();
  assert.equal(requests(), 82);
  assert.deepEqual(reports[1].lines, reports[0].lines);
  chapters[20].fen = 'new position';
  chapters[40].status = '0-1';
  await check();
  assert.equal(requests(), 85);
  assert.deepEqual(loaded.slice(-2), ['game0020', 'game0040']);
  await check(true);
  assert.equal(requests(), 166);
  assert.deepEqual(sent, []);
});

test('invalidations, expiry, reset and navigation discard saved checks', async () => {
  const { check, lbt, loaded, advance, switchRound } = finishedRound(2);
  await check();
  lbt.events.emit('chapter.action', { id: 'game0000', action: 'clearAnnotations' });
  await check();
  assert.deepEqual(loaded, ['game0000', 'game0001', 'game0000']);
  advance(300000);
  await check();
  assert.equal(loaded.length, 5);
  lbt.events.emit('round.reset', { id: 'round001' });
  await check();
  assert.equal(loaded.length, 7);
  switchRound('round002');
  switchRound('round001');
  await check();
  assert.equal(loaded.length, 9);
});

test('summary and ongoing share previews for ten seconds, analysis always reads fresh data', async () => {
  const { check, lbt, start, requests, advance } = finishedRound(2);
  await Promise.all([lbt.loadStudy('round001'), lbt.showOngoing()]);
  assert.equal(requests(), 1);
  advance(10000);
  await lbt.showOngoing();
  assert.equal(requests(), 2);
  await check();
  await start();
  assert.equal(requests(), 8);
});

test('temporary results expire sooner and reopened or unverifiable games are never cached', async () => {
  const { check, loaded, advance } = setup();
  await check();
  loaded.length = 0;
  await check();
  assert.deepEqual(loaded, ['chapter2', 'chapter4']);
  loaded.length = 0;
  advance(30000);
  await check();
  assert.equal(loaded.length, 5);
});

test('invalidating an in-flight assessment prevents it from repopulating the cache', async () => {
  const { lbt, chapters, loaded } = finishedRound(1);
  const read = () => lbt.readAssessment('round001', chapters[0], () => ({ state: 'matched' }));
  const pending = read();
  lbt.invalidateChapter(chapters[0].id);
  assert.equal(await pending, null);
  assert.equal((await read()).state, 'matched');
  assert.equal(loaded.length, 2);
});

test('batch reads seed the next scan but never replace a fresh check before a write', async () => {
  const { start, check, requests, loaded } = finishedRound(80);
  await start();
  assert.equal(requests(), 81);
  await check();
  assert.equal(requests(), 82);
  await start();
  assert.equal(loaded.length, 160);
});

test('same-round preview requests share in-flight work until invalidated', async () => {
  const { lbt, requests } = finishedRound(2);
  const a = lbt.loadStudy('round001', undefined, true);
  assert.equal(lbt.loadStudy('round001'), a);
  lbt.invalidateChapter('game0000');
  const b = lbt.loadStudy('round001');
  assert.notEqual(a, b);
  await Promise.all([a, b]);
  assert.equal(requests(), 2);
});
