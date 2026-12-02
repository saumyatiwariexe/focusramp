import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import * as core from '../core.mjs';

// Exercise the actual worker, with only its ESM import adapted for an isolated
// VM and a queue-drain hook appended. No production functions are reimplemented.
const workerSource = await readFile(new URL('../worker.js', import.meta.url), 'utf8');
const source = workerSource.replace(/^import\s*\{([^}]+)\}\s*from\s*['"]\.\/core\.mjs['"];?/m, 'const {$1} = __core;')
  + '\n globalThis.__drain = () => queue;';
const NOW = Date.UTC(2026, 11, 3, 12);
const BASE = 'chrome-extension://focusramp-test/';
const optedIn = { ...core.DEFAULTS, enabled: true, adult: true, sites: ['youtube'] };
const clone = value => structuredClone(value);

function storageArea(initial = {}) {
  const values = clone(initial);
  return {
    values,
    async get(keys) {
      if (keys == null) return clone(values);
      const wanted = typeof keys === 'string' ? [keys] : keys;
      return Object.fromEntries(wanted.filter(key => Object.hasOwn(values, key)).map(key => [key, clone(values[key])]));
    },
    async set(data) { Object.assign(values, clone(data)); },
    async remove(keys) { for (const key of typeof keys === 'string' ? [keys] : keys) delete values[key]; },
    async clear() { for (const key of Object.keys(values)) delete values[key]; },
  };
}

async function worker({ config = optedIn, session = {}, tabs = {}, alarms = {}, sessionRules = [] } = {}) {
  let now = NOW;
  const listeners = {}, updates = [], errors = [], alarmCreates = [];
  const alarmMap = new Map(Object.entries(clone(alarms)));
  const tabMap = new Map(Object.entries(clone(tabs)).map(([id, tab]) => [Number(id), tab]));
  const local = storageArea({ config, days: {} }), sessionStorage = storageArea(session);
  let dynamicRules = core.redirectRules(core.settings(config), BASE), rules = clone(sessionRules);
  const event = name => ({ addListener(fn) { (listeners[name] ||= []).push(fn); } });
  const chrome = {
    runtime: { id: 'focusramp-test', getURL: path => BASE + path, onInstalled: event('installed'), onStartup: event('startup'), onMessage: event('message'), openOptionsPage: async () => {} },
    action: { onClicked: event('clicked') },
    storage: { local, session: sessionStorage },
    alarms: {
      onAlarm: event('alarm'),
      async create(name, details) { alarmCreates.push({ name, ...clone(details) }); alarmMap.set(name, { name, ...clone(details) }); },
      async get(name) { return clone(alarmMap.get(name)); },
      async clear(name) { return alarmMap.delete(name); },
      async clearAll() { alarmMap.clear(); return true; },
    },
    declarativeNetRequest: {
      async getDynamicRules() { return clone(dynamicRules); },
      async updateDynamicRules({ removeRuleIds = [], addRules = [] }) { dynamicRules = dynamicRules.filter(rule => !removeRuleIds.includes(rule.id)).concat(clone(addRules)); },
      async getSessionRules() { return clone(rules); },
      async updateSessionRules({ removeRuleIds = [], addRules = [] }) { rules = rules.filter(rule => !removeRuleIds.includes(rule.id)).concat(clone(addRules)); },
    },
    tabs: {
      onRemoved: event('removed'),
      async get(id) { if (!tabMap.has(id)) throw new Error('No tab with id'); return clone(tabMap.get(id)); },
      async update(id, changes) {
        if (!tabMap.has(id)) throw new Error('No tab with id');
        updates.push({ id, ...clone(changes) }); Object.assign(tabMap.get(id), clone(changes)); return clone(tabMap.get(id));
      },
    },
  };
  class Clock extends Date { static now() { return now; } }
  const context = vm.createContext({ chrome, __core: core, Date: Clock, URL, console: { error: (...args) => errors.push(args.map(String).join(' ')) } });
  new vm.Script(source, { filename: 'worker.js' }).runInContext(context);
  await context.__drain();
  const api = {
    local, session: sessionStorage, alarmMap, alarmCreates, updates, errors,
    dynamicRules: () => clone(dynamicRules), sessionRules: () => clone(rules),
    advance(ms) { now += ms; },
    async emit(name, payload) {
      // Chrome's one-shot alarm is no longer scheduled when its event fires.
      if (name === 'alarm') alarmMap.delete(payload.name);
      for (const fn of listeners[name] || []) fn(payload);
      await context.__drain();
      assert.deepEqual(errors, [], 'worker event must not emit unhandled errors');
    },
    async message(message) {
      return new Promise(resolve => listeners.message[0](message, { id: chrome.runtime.id, url: BASE + 'options.html' }, resolve));
    },
  };
  assert.deepEqual(errors, [], 'startup must not emit unhandled errors');
  return api;
}

function allowanceFixture(extra = {}) {
  return {
    session: { 'allow:7': { site: 'youtube', expires: NOW + 60000 }, 'attempt:7': { site: 'youtube', resolved: true, started: NOW - 10000 } },
    sessionRules: [core.allowanceRule(7, 'youtube')],
    tabs: { 7: { id: 7, url: 'https://www.youtube.com/watch?v=private-test-value' } },
    ...extra,
  };
}

test('due allowance actively redirects the selected domain and removes allowance state', async () => {
  const app = await worker(allowanceFixture());
  app.advance(60000);
  await app.emit('alarm', { name: 'allow:7' });
  assert.deepEqual(app.updates, [{ id: 7, url: BASE + 'pause.html?site=youtube&reason=expired' }]);
  assert.equal(app.session.values['allow:7'], undefined);
  assert.equal(app.session.values['attempt:7'], undefined);
  assert.equal(app.alarmMap.has('allow:7'), false);
  assert.deepEqual(app.sessionRules(), []);
  assert.ok(!JSON.stringify(app.session.values).includes('private-test-value'), 'destination URL must not be persisted');
});

test('subdomains of the selected site expire, but hostname lookalikes do not', async () => {
  for (const [url, expected] of [['https://m.youtube.com/shorts/123', 1], ['https://youtube.com.attacker.example/', 0], ['https://notyoutube.com/', 0], ['chrome://newtab/', 0]]) {
    const app = await worker(allowanceFixture({ tabs: { 7: { id: 7, url } } }));
    app.advance(60000); await app.emit('alarm', { name: 'allow:7' });
    assert.equal(app.updates.length, expected, url);
  }
});

test('an unrelated current page or pending unrelated navigation is left alone', async () => {
  for (const tab of [
    { id: 7, url: 'https://example.com/study' },
    { id: 7, url: 'https://www.youtube.com/', pendingUrl: 'https://example.com/study' },
    { id: 7, url: 'https://www.youtube.com/', status: 'loading' },
    { id: 7, url: BASE + 'pause.html?site=youtube' },
  ]) {
    const app = await worker(allowanceFixture({ tabs: { 7: tab } }));
    app.advance(60000); await app.emit('alarm', { name: 'allow:7' });
    assert.deepEqual(app.updates, []);
    assert.equal(app.session.values['allow:7'], undefined);
    assert.deepEqual(app.sessionRules(), []);
  }
});

test('disabled monitoring and deselected sites revoke allowance without navigation', async () => {
  for (const config of [{ ...optedIn, enabled: false }, { ...optedIn, sites: [] }, { ...optedIn, sites: ['reddit'] }]) {
    const app = await worker(allowanceFixture({ config }));
    app.advance(60000); await app.emit('alarm', { name: 'allow:7' });
    assert.deepEqual(app.updates, []);
    assert.equal(app.session.values['allow:7'], undefined);
    assert.deepEqual(app.sessionRules(), []);
  }
});

test('closed tabs are cleaned up without attempting navigation or throwing', async () => {
  const app = await worker(allowanceFixture({ tabs: {} }));
  app.advance(60000); await app.emit('alarm', { name: 'allow:7' });
  assert.deepEqual(app.updates, []);
  assert.equal(app.session.values['allow:7'], undefined);
  assert.deepEqual(app.sessionRules(), []);
});

test('tab removal also clears pending attempts and alarms', async () => {
  const app = await worker(allowanceFixture());
  await app.emit('removed', 7);
  assert.deepEqual(app.session.values, {});
  assert.equal(app.alarmMap.size, 0);
  assert.deepEqual(app.sessionRules(), []);
});

test('stale or early alarm is rearmed and cannot revoke a newer allowance', async () => {
  const app = await worker(allowanceFixture());
  app.advance(30000);
  await app.session.set({ 'allow:7': { site: 'youtube', expires: NOW + 900000 } });
  await app.emit('alarm', { name: 'allow:7' });
  assert.deepEqual(app.updates, []);
  assert.equal(app.session.values['allow:7'].expires, NOW + 900000);
  assert.equal(app.alarmMap.get('allow:7').when, NOW + 900000);
  assert.equal(app.sessionRules().length, 1);
});

test('duplicate expiry alarms produce exactly one navigation', async () => {
  const app = await worker(allowanceFixture());
  app.advance(60000);
  await app.emit('alarm', { name: 'allow:7' });
  await app.emit('alarm', { name: 'allow:7' });
  assert.equal(app.updates.length, 1);
});

test('worker wake-up recreates a missing future alarm without granting more time', async () => {
  const app = await worker(allowanceFixture());
  assert.deepEqual(app.alarmCreates, [{ name: 'allow:7', when: NOW + 60000 }]);
  assert.equal(app.session.values['allow:7'].expires, NOW + 60000);
  assert.deepEqual(app.updates, []);
});

test('worker wake-up preserves an existing scheduled alarm', async () => {
  const app = await worker(allowanceFixture({ alarms: { 'allow:7': { name: 'allow:7', scheduledTime: NOW + 60000 } } }));
  assert.deepEqual(app.alarmCreates, []);
  assert.equal(app.alarmMap.size, 1);
});

test('worker wake-up reconciles an already expired allowance immediately', async () => {
  const fixture = allowanceFixture(); fixture.session['allow:7'].expires = NOW - 1000;
  const app = await worker(fixture);
  assert.equal(app.updates.length, 1);
  assert.equal(app.session.values['allow:7'], undefined);
  assert.deepEqual(app.sessionRules(), []);
});

test('delete disables rules, clears data and alarms, and makes later alarms harmless', async () => {
  const app = await worker(allowanceFixture());
  const response = await app.message({ type: 'delete' });
  assert.equal(response.ok, true);
  assert.deepEqual(app.dynamicRules(), []);
  assert.deepEqual(app.sessionRules(), []);
  assert.deepEqual(app.local.values, {});
  assert.deepEqual(app.session.values, {});
  assert.equal(app.alarmMap.size, 0);
  app.advance(60000); await app.emit('alarm', { name: 'allow:7' });
  assert.deepEqual(app.updates, []);
});
