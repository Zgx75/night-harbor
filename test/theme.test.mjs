import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/theme.js', import.meta.url), 'utf8');
const preferenceKey = 'night-harbor-theme-preference';

function loadTheme(hour, minute, { second = 0, millisecond = 0, saved = new Map() } = {}) {
  let now = new Date(2026, 11, 1, hour, minute, second, millisecond);
  let timerId = 0;
  const timers = new Map();
  const events = new Map();
  const root = { dataset: {} };
  const themeColor = { content: '#151721' };
  const localStorage = {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  };
  const document = {
    documentElement: root,
    hidden: false,
    querySelector: selector => selector.startsWith('meta') ? themeColor : null,
    addEventListener: (name, callback) => events.set(name, callback),
  };
  vm.runInNewContext(source, {
    Date: class extends Date { constructor() { super(now.getTime()); } },
    document,
    window: { localStorage, addEventListener: (name, callback) => events.set(name, callback) },
    setTimeout(callback, delay) { timers.set(++timerId, { callback, delay }); return timerId; },
    clearTimeout(id) { timers.delete(id); },
  });

  return {
    document, events, timers, root, themeColor, localStorage,
    setTime(hour, minute) { now = new Date(2026, 11, 1, hour, minute); },
    choose(value) { events.get('change')({ target: { matches: () => true, value } }); },
  };
}

test('the open page switches at both local-time boundaries', () => {
  for (const [before, after, oldTheme, newTheme, color] of [
    [6, 7, 'dark', 'light', '#edf3fa'],
    [18, 19, 'light', 'dark', '#151721'],
  ]) {
    const { timers, root, themeColor, setTime } = loadTheme(before, 59, { second: 59, millisecond: 750 });
    assert.equal(root.dataset.themePreference, 'auto');
    assert.equal(root.dataset.theme, oldTheme);
    const [timer] = timers.values();
    assert.equal(timer.delay, 250);

    setTime(after, 0);
    timer.callback();
    assert.equal(root.dataset.theme, newTheme);
    assert.equal(themeColor.content, color);
    assert.equal(timers.size, 1);
  }
});

test('manual preferences apply immediately, survive reopening and return to the clock in auto', () => {
  const saved = new Map();
  const { events, timers, root, choose, setTime } = loadTheme(12, 0, { saved });
  choose('dark');
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(saved.get(preferenceKey), 'dark');
  assert.equal(timers.size, 0);

  const reopened = loadTheme(12, 0, { saved });
  assert.equal(reopened.root.dataset.themePreference, 'dark');
  assert.equal(reopened.root.dataset.theme, 'dark');

  setTime(22, 0);
  choose('light');
  events.get('focus')();
  assert.equal(root.dataset.theme, 'light');
  assert.equal(timers.size, 0);

  choose('auto');
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(saved.get(preferenceKey), 'auto');
  assert.equal(timers.size, 1);
});

test('a change in another tab applies the saved preference and clearing it restores auto', () => {
  const { events, root, localStorage } = loadTheme(12, 0);
  events.get('storage')({ key: preferenceKey, newValue: 'dark', storageArea: localStorage });
  assert.equal(root.dataset.themePreference, 'dark');
  assert.equal(root.dataset.theme, 'dark');
  events.get('storage')({ key: null, newValue: null, storageArea: localStorage });
  assert.equal(root.dataset.themePreference, 'auto');
  assert.equal(root.dataset.theme, 'light');
});

test('a restored page updates the theme immediately and replaces any pending timer', () => {
  const { document, events, timers, root, setTime } = loadTheme(12, 0);
  setTime(0, 0);
  document.hidden = true;
  events.get('visibilitychange')();
  assert.equal(root.dataset.theme, 'light');

  document.hidden = false;
  events.get('visibilitychange')();
  assert.equal(root.dataset.theme, 'dark');
  setTime(7, 0);
  events.get('pageshow')();
  assert.equal(root.dataset.theme, 'light');
  setTime(19, 0);
  events.get('focus')();
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(timers.size, 1);
});
