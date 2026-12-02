(() => {
  if (globalThis.__paperTranslator) return;
  globalThis.__paperTranslator = true;
  const ignored = 'script,style,noscript,textarea,input,select,button,pre,code,nav,header,footer,aside,[contenteditable]:not([contenteditable="false"]),[translate="no"],.notranslate,.ltx_bibliography,.ltx_authors,.ltx_equation,.ltx_equationgroup,.pt-translation,#pt-toolbar';
  const protectedSelector = 'math,.ltx_Math,.katex,.MathJax,mjx-container,code,svg,img,a.ltx_ref,a.ltx_cite';
  let running = false, generation = 0, hidden = false, requestNumber = 0;
  const records = new Map();
  const toolbar = document.createElement('div');
  toolbar.id = 'pt-toolbar';
  const shadow = toolbar.attachShadow({mode: 'open'});
  shadow.innerHTML = '<style>:host{all:initial;position:fixed;bottom:20px;right:20px;z-index:2147483647}div{font:13px/1.5 system-ui;background:#244e3c;color:white;padding:12px 16px;border-radius:12px;box-shadow:0 4px 24px #0003;max-width:330px}button{font:inherit;cursor:pointer;background:#ffffff20;color:white;border:1px solid #ffffff50;border-radius:5px;margin:8px 6px 0 0;padding:4px 8px}span{display:block;overflow-wrap:anywhere}</style><div><span role="status"></span><button data-action="stop">暂停</button><button data-action="start">继续 / 重试</button><button data-action="toggle">显隐中文</button><button data-action="clear">移除</button></div>';
  const status = shadow.querySelector('span');
  const retryButton = document.createElement('button');
  retryButton.dataset.action = 'retry';
  retryButton.textContent = '重试失败段落';
  shadow.querySelector('div').append(retryButton);
  shadow.addEventListener('click', event => { if (event.target.dataset.action) act(event.target.dataset.action); });
  const style = document.createElement('style');
  style.textContent = '.pt-translation{display:block!important;clear:both;box-sizing:border-box;font:inherit;line-height:1.85!important;color:#28513e!important;background:#edf5ed!important;border-left:3px solid #7ba88b!important;padding:10px 14px!important;margin:8px 0 16px!important;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left!important}.pt-translation[hidden]{display:none!important}.pt-translation math,.pt-translation .ltx_Math{color:inherit}';

  function extract(element) {
    const tokens = [];
    function walk(node) {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent;
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      if (node.matches(protectedSelector)) {
        const token = `⟦KEEP${tokens.length}⟧`;
        tokens.push(node.cloneNode(true));
        return token;
      }
      if (node.matches(ignored)) return '';
      return [...node.childNodes].map(walk).join('');
    }
    return {text: walk(element).replace(/\s+/g, ' ').trim(), tokens};
  }
  function collect() {
    const root = document.querySelector('article.ltx_document, .ltx_document, article, main, [role="main"]') || document.body;
    const selector = 'h1,h2,h3,h4,h5,h6,p,li,figcaption,caption,td,th,.ltx_title,.ltx_para';
    return [...root.querySelectorAll(selector)].filter(element => {
      if (element.closest(ignored) || element.hidden || !element.getClientRects().length) return false;
      // Prefer leaf paragraphs; never translate both a container and its children.
      if (element.querySelector(selector)) return false;
      const text = extract(element).text.replace(/⟦KEEP\d+⟧/g, '');
      return /[A-Za-z]{3}/.test(text) && text.trim().length >= 10;
    });
  }
  function show(record, text) {
    const expected = record.tokens.map((_, i) => `⟦KEEP${i}⟧`);
    const actual = text.match(/⟦KEEP\d+⟧/g) || [];
    if (JSON.stringify(expected) !== JSON.stringify(actual)) {
      const error = new Error('公式、代码或引用占位符不完整，已保留原文');
      error.recoverable = true;
      throw error;
    }
    const translation = document.createElement('span');
    translation.className = 'pt-translation';
    translation.lang = 'zh-CN';
    translation.hidden = hidden;
    for (const part of text.split(/(⟦KEEP\d+⟧)/g)) {
      const match = /^⟦KEEP(\d+)⟧$/.exec(part);
      if (match) {
        const clone = record.tokens[Number(match[1])].cloneNode(true);
        for (const node of [clone, ...clone.querySelectorAll('*')]) {
          node.removeAttribute('id');
          for (const attr of [...node.attributes]) if (attr.name.startsWith('on')) node.removeAttribute(attr.name);
        }
        translation.append(clone);
      } else translation.append(document.createTextNode(part));
    }
    record.element.after(translation);
    record.output = translation;
  }
  function markFailure(record, message) {
    record.failed = true;
    record.notice?.remove();
    const notice = document.createElement('span');
    notice.className = 'pt-translation pt-failure';
    notice.textContent = `本段未翻译：${message}。可点击右下角「重试失败段落」。`;
    notice.hidden = hidden;
    record.element.after(notice);
    record.notice = notice;
  }
  async function start(retryOnly = false) {
    if (running) return;
    if (document.contentType === 'application/pdf') { status.textContent = '请打开论文的 HTML 页面'; return; }
    document.documentElement.append(style, toolbar);
    const elements = collect();
    for (const element of elements) if (!records.has(element)) records.set(element, {element, ...extract(element)});
    const queue = [...records.values()].filter(record => record.element.isConnected && !record.output && (retryOnly ? record.failed : !record.failed));
    if (!queue.length) { status.textContent = retryOnly ? '没有需要重试的失败段落' : records.size ? '没有待翻译段落；失败段落可单独重试' : '没有找到可翻译正文，请打开 arXiv HTML 页面'; return; }
    running = true;
    const run = ++generation;
    let done = [...records.values()].filter(record => record.output).length;
    let stoppedError = '';
    for (const record of queue) {
      if (!running || generation !== run) break;
      status.textContent = `已完成 ${done} / ${records.size} 段，正在${retryOnly ? '重试' : '翻译'}…`;
      try {
        if (record.text.length > 14000) {
          const error = new Error('段落超过 14000 字符，已跳过');
          error.recoverable = true;
          throw error;
        }
        const result = await chrome.runtime.sendMessage({type: 'translate', text: record.text, id: `${Date.now()}-${++requestNumber}`});
        if (!running || generation !== run) break;
        if (!result?.ok) throw new Error(result?.error || '插件连接中断，请刷新页面');
        if (record.element.isConnected) {
          show(record, result.text);
          record.notice?.remove(); record.notice = null; record.failed = false;
          record.cached = !!result.cached;
          done++;
        }
      } catch (error) {
        if (generation !== run) break;
        if (error.recoverable) {
          if (record.element.isConnected) markFailure(record, error.message);
          continue;
        }
        // Authentication, rate limits, and connection failures still stop the
        // run so a broken API configuration does not generate repeated calls.
        stoppedError = error.message;
        break;
      }
    }
    if (generation === run) {
      running = false;
      const failed = [...records.values()].filter(record => record.element.isConnected && record.failed).length;
      const cached = [...records.values()].filter(record => record.output && record.cached).length;
      status.textContent = `已完成 ${done} / ${records.size} 段（缓存 ${cached} 段），失败 ${failed} 段${stoppedError ? `。已暂停：${stoppedError}` : failed ? '。可单独重试失败段落' : done < records.size ? '，已暂停' : ''}`;
    }
  }
  function act(action) {
    if (action === 'start') { start(); return; }
    if (action === 'retry') { start(true); return; }
    if (action === 'toggle') { hidden = !hidden; for (const record of records.values()) { if (record.output) record.output.hidden = hidden; if (record.notice) record.notice.hidden = hidden; } return; }
    if (action === 'stop' || action === 'clear') {
      running = false; generation++;
      chrome.runtime.sendMessage({type: 'cancel'}).catch(() => {});
      status.textContent = '已暂停，可继续翻译';
      if (action === 'clear') {
        for (const record of records.values()) { record.output?.remove(); record.notice?.remove(); }
        records.clear(); toolbar.remove(); style.remove(); hidden = false;
      }
    }
  }
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== chrome.runtime.id || !['start', 'retry', 'stop', 'toggle', 'clear'].includes(message.action)) return;
    act(message.action);
    reply({message: message.action === 'start' ? '已开始，页面右下角可查看进度。' : '已执行'});
  });
})();
