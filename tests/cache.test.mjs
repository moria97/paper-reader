import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cacheKey, cacheEpoch, readCache, writeCache, clearCache} from '../paper-translator/cache.mjs';
const config = {base_url: 'https://example.com/v1', model: 'model-a', api_key: 'secret'};
function localStorage() {
  const data = {};
  return {data, get: async key => structuredClone({[key]: data[key]}), set: async value => Object.assign(data, structuredClone(value)), remove: async key => { delete data[key]; }};
}
test('cache keys distinguish model, endpoint and source, but not credentials', async () => {
  const key = await cacheKey(config, 'paragraph');
  assert.equal(key, await cacheKey({...config, api_key: 'different', base_url: config.base_url + '/'}, 'paragraph'));
  assert.notEqual(key, await cacheKey({...config, model: 'model-b'}, 'paragraph'));
  assert.notEqual(key, await cacheKey({...config, base_url: 'https://other.example/v1'}, 'paragraph'));
  assert.notEqual(key, await cacheKey(config, 'changed paragraph'));
});
test('persistent cache validates placeholders; clearing preserves settings and rejects in-flight saves', async () => {
  const storage = localStorage();
  storage.data.config = config;
  const source = 'Equation ⟦KEEP0⟧';
  const key = await cacheKey(config, source);
  const epoch = cacheEpoch();
  await writeCache(key, source, '缺失公式', epoch, storage);
  assert.equal(await readCache(key, source, storage), null);
  await writeCache(key, source, '公式 ⟦KEEP0⟧', epoch, storage);
  const reopened = localStorage();
  Object.assign(reopened.data, structuredClone(storage.data));
  assert.equal(await readCache(key, source, reopened), '公式 ⟦KEEP0⟧');
  await clearCache(storage);
  await writeCache(key, source, '公式 ⟦KEEP0⟧', epoch, storage);
  assert.equal(await readCache(key, source, storage), null);
  assert.deepEqual(storage.data.config, config);
});
test('concurrent writes retain entries; oldest entries evicted at capacity', async () => {
  const storage = localStorage();
  await Promise.all(['a', 'b'].map(key => writeCache(key, 'text', key, cacheEpoch(), storage)));
  assert.equal(await readCache('a', 'text', storage), 'a');
  assert.equal(await readCache('b', 'text', storage), 'b');
  storage.data.translationCacheV1 = Object.fromEntries(Array.from({length: 1000}, (_, i) => [`key${i}`, {text: 'cached', created: i}]));
  await writeCache('new', 'text', '新译文', cacheEpoch(), storage);
  assert.equal(Object.keys(storage.data.translationCacheV1).length, 1000);
  assert.equal(await readCache('key0', 'text', storage), null);
  assert.equal(await readCache('new', 'text', storage), '新译文');
});
