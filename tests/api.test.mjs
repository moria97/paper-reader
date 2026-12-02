import {test} from 'node:test';
import assert from 'node:assert/strict';
import {endpoint, translate} from '../paper-translator/api.mjs';
test('URL normalization preserves proxy prefixes and complete endpoints', () => {
  assert.equal(endpoint('https://example.com/proxy/v1/'), 'https://example.com/proxy/v1/chat/completions');
  assert.equal(endpoint('https://example.com/v1/chat/completions'), 'https://example.com/v1/chat/completions');
  assert.equal(endpoint('http://localhost:8000/v1'), 'http://localhost:8000/v1/chat/completions');
  for (const url of ['http://example.com', 'file:///tmp/a', 'https://user:key@example.com', 'https://example.com?key=secret']) assert.throws(() => endpoint(url));
});
const config = {base_url: 'https://example.com/v1', api_key: 'test-key', model: 'test-model'};
test('Chat Completions request and response contract', async () => {
  const result = await translate(config, 'Text ⟦KEEP0⟧', undefined, async (url, request) => {
    assert.equal(url, 'https://example.com/v1/chat/completions');
    assert.equal(request.headers.Authorization, 'Bearer test-key');
    const body = JSON.parse(request.body);
    assert.equal(body.model, config.model);
    assert.equal(body.messages[1].content, 'Text ⟦KEEP0⟧');
    assert.equal(request.redirect, 'error');
    return {ok: true, json: async () => ({choices: [{message: {content: '译文 ⟦KEEP0⟧'}}]})};
  });
  assert.equal(result, '译文 ⟦KEEP0⟧');
});
test('API errors and malformed results have safe messages', async () => {
  await assert.rejects(translate(config, 'text', undefined, async () => ({ok: false, status: 401})), /HTTP 401/);
  await assert.rejects(translate(config, 'text', undefined, async () => ({ok: true, json: async () => ({choices: []})})), /未返回有效译文/);
});
