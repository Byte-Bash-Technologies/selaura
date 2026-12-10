const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { buildPwa } = require('./build-pwa.cjs');

function exportFixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'selaura-pwa-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [file, data] of Object.entries({
    'index.html': '<html><head></head><body>App shell</body></html>',
    'manifest.webmanifest': '{}',
    '_expo/static/js/web/app-123.js': 'app()',
    'assets/font.ttf': 'font',
    'assets/logo.png': 'image',
    'icons/icon-192.png': 'icon',
    '_expo/static/js/web/app-123.js.map': 'private source map',
    'sw.js': 'previous worker',
  })) {
    const destination = path.join(dir, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, data);
  }
  buildPwa(dir);
  return dir;
}

function worker(t) {
  const dir = exportFixture(t);
  const listeners = {};
  const stores = new Map();
  const downloaded = [];
  const origin = 'https://selaura.example';
  const key = input => new URL(typeof input === 'string' ? input : input.url, origin).href;
  let online = true;
  let skipWaiting = 0;
  let claimed = false;
  const cacheApi = {
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const entries = stores.get(name);
      return {
        async addAll(files) { for (const file of files) { downloaded.push(file); entries.set(key(file), new Response(fs.readFileSync(path.join(dir, file)))); } },
        async match(input) { return entries.get(key(input))?.clone(); },
        async put(input, value) { entries.set(key(input), value.clone()); },
      };
    },
  };
  vm.runInNewContext(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'), {
    URL, Set, Response, caches: cacheApi,
    fetch: async request => {
      if (!online) throw new TypeError('offline');
      return new Response('network: ' + key(request));
    },
    self: {
      location: { origin },
      addEventListener: (event, callback) => { listeners[event] = callback; },
      skipWaiting: () => { skipWaiting++; },
      clients: { claim: async () => { claimed = true; } },
    },
  });
  return {
    dir,
    stores, downloaded, cacheApi,
    get skipped() { return skipWaiting; },
    get claimed() { return claimed; },
    offline() { online = false; },
    message(data) { listeners.message({ data }); },
    async lifecycle(type) { let promise; listeners[type]({ waitUntil: p => { promise = p; } }); await promise; },
    request(url, options = {}) {
      let response;
      const request = { url: new URL(url, origin).href, method: 'GET', mode: 'cors', headers: new Headers(), ...options };
      listeners.fetch({ request, respondWith: promise => { response = promise; } });
      return response;
    },
  };
}

test('build version is repeatable and changes when deployed content changes', t => {
  const dir = exportFixture(t);
  const first = buildPwa(dir);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.equal((html.match(/rel="manifest"/g) || []).length, 1);
  assert.match(html, /href="\/icons\/apple-touch-icon\.png"/);
  assert.deepEqual(buildPwa(dir), first);
  fs.appendFileSync(path.join(dir, 'index.html'), 'new release');
  assert.notEqual(buildPwa(dir).version, first.version);
  assert.equal(first.shellFiles, 5);
  assert.equal(first.staticFiles, 6);
});

test('offline startup includes the shell, JavaScript, fonts, and install icons', async t => {
  const sw = worker(t);
  await sw.lifecycle('install');
  sw.offline();
  for (const file of ['/_expo/static/js/web/app-123.js', '/assets/font.ttf', '/icons/icon-192.png']) {
    assert.equal((await sw.request(file)).status, 200);
  }
  assert.equal(await (await sw.request('/classes/123', { mode: 'navigate' })).text(), fs.readFileSync(path.join(sw.dir, 'index.html'), 'utf8'));
  assert.ok(!sw.downloaded.some(file => file.endsWith('.map') || file === '/assets/logo.png'));
});

test('private requests, API data, signed URLs, and writes bypass the cache', async t => {
  const sw = worker(t);
  await sw.lifecycle('install');
  for (const [url, options] of [
    ['/api/classes', {}], ['/api/auth/me', {}], ['/attachments/secret.pdf', {}],
    ['https://api.example/classes', {}], ['/assets/logo.png?token=secret', {}],
    ['/assets/logo.png', { method: 'POST' }],
    ['/assets/logo.png', { headers: new Headers({ Authorization: 'Bearer private' }) }],
  ]) assert.equal(sw.request(url, options), undefined, url);
});

test('navigation uses the network without storing OAuth parameters or personalized HTML', async t => {
  const sw = worker(t);
  await sw.lifecycle('install');
  const url = '/callback?code=private-code';
  assert.match(await (await sw.request(url, { mode: 'navigate' })).text(), /network:/);
  sw.offline();
  assert.equal(await (await sw.request(url, { mode: 'navigate' })).text(), fs.readFileSync(path.join(sw.dir, 'index.html'), 'utf8'));
  assert.ok([...sw.stores.values()].every(cache => [...cache.keys()].every(key => !key.includes('private-code'))));
});

test('only known static images are cached on demand', async t => {
  const sw = worker(t);
  await sw.lifecycle('install');
  await sw.request('/assets/logo.png');
  await sw.request('/assets/unknown.png');
  sw.offline();
  assert.equal((await sw.request('/assets/logo.png')).status, 200);
  await assert.rejects(sw.request('/assets/unknown.png'), /offline/);
});

test('updates wait for user consent and preserve assets needed by an older tab', async t => {
  const sw = worker(t);
  await sw.cacheApi.open('selaura-student-static-obsolete');
  const previous = await sw.cacheApi.open('selaura-student-static-previous');
  await previous.put('/_expo/static/js/web/old.js', new Response('previous bundle'));
  await sw.cacheApi.open('unrelated-app-cache');
  await sw.lifecycle('install');
  assert.equal(sw.skipped, 0);
  sw.message({ type: 'unrelated' });
  assert.equal(sw.skipped, 0);
  sw.message({ type: 'ACTIVATE_UPDATE' });
  assert.equal(sw.skipped, 1);
  await sw.lifecycle('activate');
  assert.equal(sw.claimed, true);
  assert.equal(sw.stores.has('selaura-student-static-obsolete'), false);
  assert.equal(sw.stores.has('unrelated-app-cache'), true);
  sw.offline();
  assert.equal(await (await sw.request('/_expo/static/js/web/old.js')).text(), 'previous bundle');
});

test('missing offline shell returns a useful unavailable response', async t => {
  const sw = worker(t);
  sw.offline();
  const response = await sw.request('/', { mode: 'navigate' });
  assert.equal(response.status, 503);
  assert.match(await response.text(), /Reconnect/);
});
