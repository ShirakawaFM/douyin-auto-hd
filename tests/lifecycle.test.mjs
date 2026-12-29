import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('disabled extension is idle and re-enabling creates only one scanner', () => {
  const timers = new Set();
  const observers = new Set();
  const events = {};
  let onMessage, onStorage;
  const schedule = (fn) => { timers.add(fn); return fn; };
  const cancel = (fn) => timers.delete(fn);
  const context = {
    window: { addEventListener() {} },
    document: { body: {}, addEventListener(type, fn) { events[type] = fn; } },
    MutationObserver: class {
      observe() { observers.add(this); }
      disconnect() { observers.delete(this); }
    },
    chrome: {
      runtime: { onMessage: { addListener(fn) { onMessage = fn; } } },
      storage: {
        local: { get(key, cb) { cb({ [key]: { enabled: false } }); }, set() {} },
        onChanged: { addListener(fn) { onStorage = fn; } },
      },
    },
    setTimeout: schedule, clearTimeout: cancel, setInterval: schedule, clearInterval: cancel,
  };
  vm.runInNewContext(readFileSync(new URL('../content.js', import.meta.url), 'utf8'), context);
  const counts = () => [timers.size, observers.size];
  const update = enabled => onStorage({ douyinAutoHDConfig: { newValue: { enabled } } }, 'local');
  assert.deepEqual(counts(), [0, 0]);
  update(true);
  update(true);
  assert.deepEqual(counts(), [2, 1]);
  onMessage({ type: 'SET_ENABLED', value: false }, {}, () => {});
  events.play({ target: { tagName: 'VIDEO' } });
  let touched = false;
  events.click(new Proxy({}, { get() { touched = true; } }));
  assert.equal(touched, false);
  assert.deepEqual(counts(), [0, 0]);
  update(true);
  assert.deepEqual(counts(), [2, 1]);
});
