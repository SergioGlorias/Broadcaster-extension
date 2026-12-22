const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

function setup(onLoad = () => {}, confirmed = true) {
  const sent = [], alerts = [], loaded = [];
  let round = 'round001', click;
  const button = {
    addClass() { return this; }, attr() { return this; }, prop() { return this; },
    text() { return this; }, on(_, fn) { click = fn; return this; },
    parent() { return this; }, children() { return this; }, before() {},
  };
  const lbt = {
    confirm: async () => confirmed,
    $: () => button, roundGear: () => button, roundId: () => round,
    icons: {}, t: key => key, onDomChange: fn => fn(),
    sendToStudy: (...args) => sent.push(args), alert: msg => alerts.push(msg),
  };
  const chapters = ['1-0', '*', '0-1', '½-½', '1-0', undefined, '0-1']
    .map((status, i) => ({ id: 'chapter' + i, status }));
  async function fetch(url) {
    if (url === '/study/round001?chapters=1')
      return Response.json({ study: { id: round, chapters } });
    const id = url.split('/').pop();
    loaded.push(id);
    const chapter = { id, tags: [['Result', id === 'chapter4' ? '*' : '1-0']] };
    if (['chapter2', 'chapter3'].includes(id)) chapter.serverEval = { done: id === 'chapter2' };
    const response = Response.json({ study: { id: round, chapter } });
    onLoad(() => { round = 'round002'; });
    return response;
  }
  runInNewContext(readFileSync('src/features/analyse-round.js', 'utf8'),
    { window: { __lbt: lbt }, fetch, AbortSignal });
  return { sent, alerts, loaded, start: () => click({ preventDefault() {}, stopPropagation() {} }) };
}

test('skips ongoing, reopened, pending and analysed games and ignores overlapping clicks', async () => {
  const { sent, loaded, alerts, start } = setup();
  start();
  start();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(loaded, ['chapter0', 'chapter2', 'chapter3', 'chapter4', 'chapter6']);
  assert.deepEqual(sent, [['requestAnalysis', 'chapter0'], ['requestAnalysis', 'chapter6']]);
  assert.deepEqual(alerts, ['analyseRoundDone: 2']);
});

test('stops if the round changes during a chapter lookup', async () => {
  const { sent, loaded, start } = setup(changeRound => changeRound());
  start();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(loaded, ['chapter0']);
  assert.deepEqual(sent, []);
});

test('cancelling skips analysis and the completion alert', async () => {
  const { sent, loaded, alerts, start } = setup(undefined, false);
  start();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(loaded, []);
  assert.deepEqual(sent, []);
  assert.deepEqual(alerts, []);
});
