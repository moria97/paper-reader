const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const launchOptions = {headless: true};
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    launchOptions.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  }
  const browser = await chromium.launch(launchOptions);
  try {
    const page = await browser.newPage();
    await page.setContent('<article class="ltx_document"><h1>A scientific paper</h1><div class="ltx_para"><p>The equation <math id="eq"><mi>x</mi></math> explains the results and <code>foo()</code> stays unchanged.</p></div><p>Another paragraph about model performance.</p><pre>Do not translate this code</pre><div class="ltx_bibliography"><p>Reference article about science.</p></div></article>');
    await page.evaluate(() => {
      globalThis.listeners = [];
      globalThis.calls = [];
      globalThis.chrome = {runtime: {id: 'test', onMessage: {addListener: fn => listeners.push(fn)}, sendMessage: async message => {
        if (message.type === 'cancel') return {ok: true};
        calls.push(message.text);
        return {ok: true, text: '中文译文 ' + (message.text.match(/⟦KEEP\d+⟧/g) || []).join(' ')};
      }}};
      globalThis.action = action => listeners[0]({action}, {id: 'test'}, () => {});
    });
    const script = fs.readFileSync(path.join(__dirname, '../paper-translator/content.js'), 'utf8');
    await page.addScriptTag({content: script});
    await page.addScriptTag({content: script});
    assert.equal(await page.evaluate(() => listeners.length), 1);
    await page.evaluate(() => action('start'));
    await page.waitForFunction(() => document.querySelectorAll('.pt-translation').length === 3, null, {timeout: 5000}).catch(async error => {
      console.log(await page.evaluate(() => ({calls, html: document.body.innerHTML, status: document.querySelector('#pt-toolbar')?.shadowRoot.textContent})));
      throw error;
    });
    assert.equal(await page.locator('.pt-translation math').count(), 1);
    assert.equal(await page.locator('.pt-translation code').textContent(), 'foo()');
    assert.equal(await page.locator('#eq').count(), 1);
    assert.equal(await page.evaluate(() => calls.length), 3);
    assert.equal(await page.evaluate(() => calls.some(text => text.includes('Reference article'))), false);
    await page.evaluate(() => action('toggle'));
    assert.equal(await page.locator('.pt-translation[hidden]').count(), 3);
    await page.evaluate(() => action('start'));
    assert.equal(await page.evaluate(() => calls.length), 3);
    await page.evaluate(() => action('clear'));
    assert.equal(await page.locator('.pt-translation').count(), 0);
    assert.equal(await page.locator('math').count(), 1);
    // A late response after pause must not insert stale output.
    await page.evaluate(() => {
      chrome.runtime.sendMessage = message => message.type === 'cancel' ? Promise.resolve({ok: true}) : new Promise(resolve => { globalThis.resolvePending = resolve; });
      action('start'); action('stop'); resolvePending({ok: true, text: '过期译文'});
    });
    assert.equal(await page.locator('.pt-translation').count(), 0);
    await page.evaluate(() => {
      action('clear'); calls.length = 0;
      chrome.runtime.sendMessage = async message => {
        if (message.type === 'cancel') return {ok: true};
        calls.push(message.text);
        return {ok: true, text: '缺失占位符的译文'};
      };
      action('start');
    });
    await page.waitForFunction(() => document.querySelector('#pt-toolbar').shadowRoot.querySelector('[role="status"]').textContent.includes('失败 1 段'));
    assert.equal(await page.evaluate(() => calls.length), 3, 'continues after bad placeholders');
    assert.equal(await page.locator('.pt-failure').count(), 1);
    assert.equal(await page.locator('.pt-translation:not(.pt-failure)').count(), 2);
    assert.equal(await page.locator('#eq').count(), 1, 'original formula stays intact');
    await page.evaluate(() => action('start'));
    assert.equal(await page.evaluate(() => calls.length), 3, 'normal resume skips marked failures');
    await page.evaluate(() => {
      chrome.runtime.sendMessage = async message => {
        calls.push(message.text);
        return {ok: true, text: '正确译文 ' + (message.text.match(/⟦KEEP\d+⟧/g) || []).join(' ')};
      };
      action('retry');
    });
    await page.waitForFunction(() => !document.querySelector('.pt-failure'));
    assert.equal(await page.evaluate(() => calls.length), 4, 'retry only failed paragraph');
    assert.equal(await page.locator('.pt-translation math').count(), 1);
    await page.evaluate(() => {
      action('clear'); calls.length = 0;
      chrome.runtime.sendMessage = async message => {
        if (message.type === 'cancel') return {ok: true};
        calls.push(message.text);
        return {ok: false, error: 'API 请求失败（HTTP 401）'};
      };
      action('start');
    });
    await page.waitForFunction(() => document.querySelector('#pt-toolbar').shadowRoot.querySelector('[role="status"]').textContent.includes('HTTP 401'));
    assert.equal(await page.evaluate(() => calls.length), 1, 'API configuration failures still stop');
    console.log('PASS: extraction, preservation, pause race, skip malformed placeholders, retry failures only, stop on API error');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
