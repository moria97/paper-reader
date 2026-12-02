for (const action of ['start', 'stop', 'toggle', 'clear']) document.getElementById(action).onclick = async () => {
  const status = document.getElementById('status');
  try {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    if (!/^https?:/.test(tab?.url || '')) throw new Error('请打开普通 HTTP(S) 网页；浏览器内部页面与 PDF 不支持');
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['content.js']});
    const result = await chrome.tabs.sendMessage(tab.id, {action});
    status.textContent = result?.message || '已执行';
  } catch (error) { status.textContent = `无法执行：${error.message}`; }
};
