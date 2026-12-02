import {endpoint} from './api.mjs';
const $ = id => document.getElementById(id);
const clearButton = $('clear-cache');
clearButton.addEventListener('click', async () => {
  clearButton.disabled = true;
  try {
    const result = await chrome.runtime.sendMessage({type: 'clearCache'});
    $('status').textContent = result?.ok ? '本地翻译缓存已清空，API 设置和密钥已保留。' : result?.error || '后台未响应，请重新打开设置页';
  } catch (error) { $('status').textContent = `清空失败：${error.message}`; }
  finally { clearButton.disabled = false; }
});
const {config} = await chrome.storage.local.get('config');
for (const key of ['base_url', 'api_key', 'model']) $(key).value = config?.[key] || '';
$('settings').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const config = Object.fromEntries(['base_url', 'api_key', 'model'].map(key => [key, $(key).value.trim()]));
    const origin = new URL(endpoint(config.base_url)).origin + '/*';
    if (!config.api_key || !config.model) throw new Error('请完整填写三个参数');
    if (!await chrome.permissions.request({origins: [origin]})) throw new Error('需要授权 API 域名访问权限才能翻译');
    await chrome.storage.local.set({config});
    $('status').textContent = '已保存，可以打开论文并点击插件开始翻译。';
  } catch (error) { $('status').textContent = error.message; }
});
$('test').addEventListener('click', async () => {
  $('test').disabled = true;
  $('status').textContent = '正在测试已保存的配置…';
  try {
    const result = await chrome.runtime.sendMessage({type: 'test', id: crypto.randomUUID()});
    if (!result || typeof result.ok !== 'boolean') throw new Error('后台未返回响应。请在 chrome://extensions 中重新加载插件，再关闭并重新打开设置页面');
    $('status').textContent = result.ok ? `连接成功：${result.text}` : result.error;
  } catch (error) {
    $('status').textContent = `连接测试失败：${error.message || '未知错误'}`;
  }
  finally { $('test').disabled = false; }
});
