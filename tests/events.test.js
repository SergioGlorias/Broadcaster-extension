const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

function setup() {
  const window = {}, errors = [];
  runInNewContext(readFileSync('src/events.js', 'utf8'), {
    window, console: { error: (...args) => errors.push(args) },
  });
  return { events: window.__lbt.events, errors };
}

test('listeners receive one notification and can unsubscribe with off or the returned function', () => {
  const { events } = setup();
  const calls = [];
  const listener = data => calls.push(data.id);
  const stop = events.on('chapter.result', listener);
  events.on('chapter.result', listener);
  events.on('chapter.add', listener);
  events.emit('chapter.result', { id: 'a' });
  stop();
  events.emit('chapter.result', { id: 'b' });
  events.emit('chapter.add', { id: 'c' });
  events.off('chapter.add', listener);
  events.emit('chapter.add', { id: 'd' });
  assert.deepEqual(calls, ['a', 'c']);
});

test('one failed listener does not block the rest', () => {
  const { events, errors } = setup();
  events.on('round.change', () => { throw new Error('test'); });
  let called = false;
  events.on('round.change', () => { called = true; });
  events.emit('round.change', { id: 'round002' });
  assert.equal(called, true);
  assert.equal(errors.length, 1);
});
