import {endpoint, translate} from './api.mjs';
import {cacheKey, cacheEpoch, readCache, writeCache, clearCache} from './cache.mjs';

const ready = chrome.storage.local.setAccessLevel({accessLevel: 'TRUSTED_CONTEXTS'});
const requests = new Map();
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  if (message.type === 'clearCache') {
    if (sender.url !== chrome.runtime.getURL('options.html')) { reply({ok: false, error: '只能从设置页面清空缓存'}); return; }
    ready.then(() => clearCache()).then(() => reply({ok: true}), () => reply({ok: false, error: '清空缓存失败，请重试'}));
    return true;
  }
  if (message.type === 'cancel' && sender.tab) {
    for (const [key, controller] of requests) if (key.startsWith(`${sender.tab.id}:`)) controller.abort();
    reply({ok: true}); return;
  }
  if (message.type !== 'translate' && message.type !== 'test') return;
  // Extension settings may run in a regular tab. Authorize by the extension
  // document URL rather than assuming all tab senders are content scripts.
  if (message.type === 'test' && sender.url !== chrome.runtime.getURL('options.html')) {
    reply({ok: false, error: '连接测试只能从插件设置页面发起'});
    return;
  }
  if (message.type === 'translate' && (!sender.tab || sender.frameId !== 0)) return;
  (async () => {
    await ready;
    const {config} = await chrome.storage.local.get('config');
    if (!config?.base_url || !config.api_key || !config.model) throw new Error('请先在插件设置中填写并保存 API 参数');
    const text = message.type === 'test' ? 'Large language models can help researchers read scientific papers.' : message.text;
    if (typeof text !== 'string' || !text.trim() || text.length > 14000) throw new Error('待翻译段落为空或过长（上限 14000 字符）');
    const epoch = cacheEpoch();
    let cacheId;
    if (message.type === 'translate') {
      cacheId = await cacheKey(config, text);
      const cached = await readCache(cacheId, text).catch(() => null);
      if (cached) return {ok: true, text: cached, cached: true};
    }
    const origin = new URL(endpoint(config.base_url)).origin + '/*';
    if (!await chrome.permissions.contains({origins: [origin]})) throw new Error('API 域名权限未授权，请重新保存设置');
    const key = `${sender.tab?.id ?? 'test'}:${message.id}`;
    if (requests.has(key)) throw new Error('请求已在进行');
    const controller = new AbortController();
    requests.set(key, controller);
    const timer = setTimeout(() => controller.abort(), 24000);
    try {
      const result = await translate(config, text, controller.signal);
      if (cacheId && !controller.signal.aborted) await writeCache(cacheId, text, result, epoch).catch(() => {});
      return {ok: true, text: result, cached: false};
    }
    finally { clearTimeout(timer); requests.delete(key); }
  })().then(reply, error => reply({ok: false, error: error.name === 'AbortError' ? '请求已停止或超时，可点击继续重试' : error.message}));
  return true;
});
