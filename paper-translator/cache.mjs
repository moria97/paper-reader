import {endpoint} from './api.mjs';

const STORE = 'translationCacheV1';
const MAX_BYTES = 4 * 1024 * 1024;
let pending = Promise.resolve();
let epoch = 0;
function serialized(task) {
  const next = pending.then(task);
  pending = next.catch(() => {});
  return next;
}
export function placeholdersMatch(source, result) {
  return typeof result === 'string' && result.trim().length > 0 &&
    JSON.stringify(source.match(/⟦KEEP\d+⟧/g) || []) === JSON.stringify(result.match(/⟦KEEP\d+⟧/g) || []);
}
export async function cacheKey(config, text) {
  // Version the translation contract; never put API credentials in cache keys.
  const bytes = new TextEncoder().encode(JSON.stringify(['academic-zh-v1', endpoint(config.base_url), config.model, text]));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
export function cacheEpoch() { return epoch; }
export function readCache(key, text, storage = chrome.storage.local) {
  return serialized(async () => {
    const data = (await storage.get(STORE))[STORE] || {};
    const entry = data[key];
    return entry && placeholdersMatch(text, entry.text) ? entry.text : null;
  });
}
export function writeCache(key, source, text, expectedEpoch, storage = chrome.storage.local) {
  return serialized(async () => {
    if (expectedEpoch !== epoch || !placeholdersMatch(source, text)) return;
    const data = (await storage.get(STORE))[STORE] || {};
    data[key] = {text, created: Date.now()};
    const oldest = Object.keys(data).sort((a, b) => data[a].created - data[b].created);
    while (oldest.length > 1000 || new TextEncoder().encode(JSON.stringify(data)).length > MAX_BYTES) delete data[oldest.shift()];
    await storage.set({[STORE]: data});
  });
}
export function clearCache(storage = chrome.storage.local) {
  epoch++;
  return serialized(() => storage.remove(STORE));
}
