// Optional DOM tests. Set LILA_CASH to Lila's public/javascripts/vendor/cash.min.js
// and make jsdom available to Node. Neither dependency ships with the extension.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

for (const size of [100, 200]) {
  test(`incremental updates for ${size} boards`, { skip: !process.env.LILA_CASH }, async t => {
    const { JSDOM } = require('jsdom');
    const { window } = new JSDOM(`<body>
      <div class="relay-admin"><h2><a href="/broadcast/round/round001/edit"></a></h2><div class="log">0</div></div>
      <div class="study__chapters"><div class="study-list"></div></div>
      <div class="relay-games"><a class="relay-game" href="/broadcast/t/r/round001/chap0000">
        <span class="relay-game__player"><span><span class="mini-game__clock">45</span></span></span>
      </a></div>`, { runScripts: 'outside-only', pretendToBeVisual: true });
    t.after(() => window.close());
    const d = window.document;
    const frame = async () => {
      await Promise.resolve(); // deliver mutations before scheduling the assertion
      await new Promise(resolve => window.requestAnimationFrame(resolve));
    };
    const list = d.querySelector('.study-list');
    const rows = Array.from({ length: size }, (_, i) => {
      const row = d.createElement('button');
      row.dataset.id = 'chap' + String(i).padStart(4, '0');
      row.innerHTML = '<h3>Game</h3><res>*</res>';
      const gear = d.createElement('button');
      gear.className = 'act';
      row.append(gear);
      list.append(row);
      return row;
    });
    let buttonListeners = 0, delegates = 0;
    const listen = window.EventTarget.prototype.addEventListener;
    window.EventTarget.prototype.addEventListener = function(type, fn, options) {
      if (type === 'click' && this.matches?.('.lbt-delete-chapter, .lbt-reanalyse-chapter')) buttonListeners++;
      if (type === 'click' && this === d && options === true) delegates++;
      return listen.call(this, type, fn, options);
    };
    for (const file of [process.env.LILA_CASH, ...require('../manifest.json').content_scripts[0].js])
      window.eval(readFileSync(file, 'utf8'));
    await frame();
    const tools = window.__lbt;
    assert.equal(buttonListeners, 0);
    assert.equal(delegates, 1);
    assert.equal(d.querySelectorAll('.lbt-delete-chapter, .lbt-reanalyse-chapter').length, 2 * size);
    const events = [], invalidated = [];
    for (const name of ['chapter.result', 'chapter.remove', 'chapter.add', 'round.change'])
      tools.events.on(name, data => events.push([name, data.id]));
    const invalidate = tools.invalidateChapter;
    tools.invalidateChapter = id => { invalidated.push(id); invalidate(id); };
    const read = tools.chapterResult;
    let reads = 0;
    tools.chapterResult = row => { reads++; return read(row); };
    const summary = () => [...d.querySelectorAll('.lbt-round-summary strong')].map(e => Number(e.textContent));
    const mode = row => row.querySelector('.lbt-reanalyse-chapter').dataset.mode;
    d.querySelector('.log').textContent = 'Updated';
    d.querySelector('.mini-game__clock').firstChild.data = '44';
    await frame();
    assert.equal(reads, 0);
    rows[0].querySelector('res').firstChild.data = '1-0';
    await frame();
    assert.equal(reads, 1);
    assert.deepEqual(events, [['chapter.result', 'chap0000']]);
    assert.deepEqual(invalidated, ['chap0000']);
    assert.equal(mode(rows[0]), 'finished');
    assert.deepEqual(summary(), [size, 1, size - 1]);

    reads = 0;
    rows[0].querySelector('res').remove();
    rows[1].querySelector('res').textContent = '½-½';
    rows[1].querySelector('res').textContent = '0-1';
    await frame();
    assert.equal(reads, 2);
    assert.equal(mode(rows[0]), 'ongoing');
    assert.equal(mode(rows[1]), 'finished');
    assert.deepEqual(summary(), [size, 1, size - 1]);

    assert.equal(events.length, 3);
    events.length = 0;
    list.prepend(rows[1]);
    await frame();
    assert.deepEqual(events, []);
    rows[2].remove();
    await frame();
    list.append(rows[2]);
    await frame();
    assert.deepEqual(events, [['chapter.remove', 'chap0002'], ['chapter.add', 'chap0002']]);
    list.replaceChildren(rows[1], rows[0]);
    await frame();
    assert.deepEqual(summary(), [2, 1, 1]);
    assert.equal(list.querySelectorAll('.lbt-reanalyse-chapter').length, 2);
    // A replacement row must work without installing new listeners.
    const replacement = d.createElement('button');
    replacement.dataset.id = 'chap0001';
    replacement.innerHTML = '<h3>New</h3><res>1-0</res>';
    const gear = d.createElement('button');
    gear.className = 'act';
    replacement.append(gear);
    rows[1].replaceWith(replacement);
    await frame();
    let opened = 0;
    replacement.onclick = () => opened++;
    const sent = [];
    tools.confirmDialog = async () => true;
    window.lichess = { pubsub: { emit: (_, action, id) => sent.push([action, id]) } };
    replacement.querySelector('.lbt-reanalyse-chapter').dispatchEvent(
      new window.MouseEvent('click', { bubbles: true, shiftKey: true }));
    await frame();
    replacement.querySelector('.lbt-delete-chapter').click();
    await frame();
    assert.deepEqual(sent, ['clearAnnotations', 'clearVariations', 'deleteChapter'].map(a => [a, 'chap0001']));
    assert.equal(opened, 0);
    assert.equal(buttonListeners, 0);
    gear.click();
    assert.equal(opened, 1);

    function hide(hidden) {
      Object.defineProperty(d, 'hidden', { configurable: true, value: hidden });
      d.dispatchEvent(new window.Event('visibilitychange'));
    }
    tools.roundProgress('round001', 'checking', 0, 0);
    hide(true);
    reads = 0;
    replacement.querySelector('res').textContent = '*';
    tools.roundProgress('round001', 'checking', 1, 2);
    tools.roundReport('round001', ['finished'], [], false);
    await frame();
    assert.equal(reads, 0);
    assert.equal(mode(replacement), 'finished');
    assert.equal(d.querySelector('.lbt-report [role=status]').textContent, 'checking');
    hide(false);
    await frame();
    assert.deepEqual(summary(), [2, 0, 2]);
    assert.equal(mode(replacement), 'ongoing');
    assert.equal(d.querySelector('.lbt-report [role=status]').textContent, 'finished');
    assert.equal(d.querySelectorAll('.lbt-report').length, 1);
    d.querySelector('.study__chapters').remove();
    await frame();
    assert.deepEqual(summary(), [1, 0, 1]);
    d.querySelector('.relay-game__player').innerHTML = '<good>1</good>';
    await frame();
    assert.deepEqual(summary(), [1, 1, 0]);
    events.length = 0;
    d.querySelector('.relay-admin h2 a').href = '/broadcast/round/round002/edit';
    d.querySelector('.relay-game').href = '/broadcast/t/r/round002/chap0005';
    await frame();
    assert.deepEqual(events, [['round.change', 'round002']]);
  });
}

test('round check uses an SVG with or without the native search control', { skip: !process.env.LILA_CASH }, async t => {
  const { JSDOM } = require('jsdom');
  const { window } = new JSDOM(`<body>
    <div class="relay-admin"><h2><a href="/broadcast/round/round001/edit"></a></h2></div>
    <button class="relay-tour__side__search"><svg><use href="/images/icons/search.svg#icon"/></svg></button>
    <div class="study__chapters"><div class="study-list"><button data-id="game0001"><res>*</res></button></div></div>
  </body>`, { runScripts: 'outside-only', pretendToBeVisual: true });
  t.after(() => window.close());
  for (const file of [process.env.LILA_CASH, ...require('../manifest.json').content_scripts[0].js])
    window.eval(readFileSync(file, 'utf8'));
  const d = window.document;
  const native = d.querySelector('.relay-tour__side__search svg');
  const check = () => d.querySelector('.lbt-check-round');
  assert.equal(check().hasAttribute('data-icon'), false);
  assert.ok(check().getAttribute('aria-label'));
  assert.notEqual(check().querySelector('svg'), native);
  assert.equal(check().querySelector('use').getAttribute('href'), '/images/icons/search.svg#icon');
  assert.ok(d.querySelector('.lbt-analyse-round[data-icon]'));
  native.remove();
  check().remove();
  await Promise.resolve();
  await new Promise(resolve => window.requestAnimationFrame(resolve));
  const path = check().querySelector('svg[aria-hidden="true"] path');
  assert.equal(path.namespaceURI, 'http://www.w3.org/2000/svg');
  assert.equal(path.getAttribute('stroke'), 'currentColor');
});
