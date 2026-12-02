import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import {cacheKey, cacheEpoch, readCache, writeCache, clearCache} from '../paper-translator/cache.mjs';

test('settings tab can test API; web content cannot invoke settings test', async () => {
  let listener;
  let calls = 0;
  const source = (await fs.readFile(new URL('../paper-translator/background.js', import.meta.url), 'utf8')).replace(/^import .*;\n/gm, '');
  const config = {base_url: 'https://example.com/v1', api_key: 'mock', model: 'mock'};
  const chrome = {
    runtime: {id: 'extension-id', getURL: name => `chrome-extension://extension-id/${name}`, onMessage: {addListener: fn => { listener = fn; }}},
    storage: {local: {setAccessLevel: async () => {}, get: async () => ({config})}},
    permissions: {contains: async () => true}
  };
  vm.runInNewContext(source, {chrome, URL, Map, AbortController, setTimeout, clearTimeout, cacheEpoch: () => 0,
    endpoint: base => `${base}/chat/completions`,
    translate: async () => { calls++; return '测试译文'; }
  });
  const send = sender => new Promise(resolve => listener({type: 'test', id: '1'}, sender, resolve));
  const result = await send({id: 'extension-id', tab: {id: 5}, url: chrome.runtime.getURL('options.html')});
  assert.equal(result.ok, true);
  assert.equal(result.text, '测试译文');
  const denied = await send({id: 'extension-id', tab: {id: 6}, url: 'https://example.com/article'});
  assert.equal(denied.ok, false);
  assert.equal(calls, 1);
});

test('background reuses persistent translation across service worker restarts', async () => {
  const source = (await fs.readFile(new URL('../paper-translator/background.js', import.meta.url), 'utf8')).replace(/^import .*;\n/gm, '');
  const data = {config: {base_url: 'https://example.com/v1', api_key: 'mock', model: 'mock'}};
  const storage = {
    setAccessLevel: async () => {}, get: async key => structuredClone({[key]: data[key]}),
    set: async value => Object.assign(data, structuredClone(value)), remove: async key => { delete data[key]; }
  };
  let calls = 0;
  function startWorker() {
    let listener;
    const chrome = {
      runtime: {id: 'extension-id', getURL: name => `chrome-extension://extension-id/${name}`, onMessage: {addListener: fn => { listener = fn; }}},
      storage: {local: storage}, permissions: {contains: async () => true}
    };
    vm.runInNewContext(source, {chrome, URL, Map, AbortController, setTimeout, clearTimeout,
      endpoint: base => `${base}/chat/completions`, cacheKey, cacheEpoch,
      readCache: (key, text) => readCache(key, text, storage),
      writeCache: (key, text, result, epoch) => writeCache(key, text, result, epoch, storage),
      clearCache: () => clearCache(storage),
      translate: async () => { calls++; return '测试译文'; }
    });
    return message => new Promise(resolve => listener(message, {id: 'extension-id', tab: {id: 7}, frameId: 0, url: 'https://arxiv.org/html/test'}, resolve));
  }
  let send = startWorker();
  const first = await send({type: 'translate', id: '1', text: 'A scientific paragraph.'});
  assert.equal(first.cached, false);
  send = startWorker();
  const second = await send({type: 'translate', id: '2', text: 'A scientific paragraph.'});
  assert.equal(second.cached, true);
  assert.equal(calls, 1);
  await send({type: 'translate', id: '3', text: 'A changed scientific paragraph.'});
  assert.equal(calls, 2);
});
