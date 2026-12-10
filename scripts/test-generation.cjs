const assert = require('node:assert/strict');
const handler = require('../api/generate.js');
async function call(body, method = 'POST') {
  const res = { setHeader() {}, status(n) { this.code = n; return this; }, json(value) { this.value = value; return this; } };
  await handler({ method, body, headers: {} }, res);
  return res;
}
(async () => {
  process.env.XAI_API_KEY = 'test-secret';
  let calls = [];
  global.fetch = async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return { ok: true, json: async () => ({ data: [{ b64_json: 'aW1hZ2U=' }] }) }; };
  assert.equal((await call({ prompt: '' })).code, 400);
  assert.equal((await call({ prompt: 'adult fashion photo', dollReferenceImageUri: 'http://127.0.0.1/private' })).code, 400);
  assert.equal(calls.length, 0);
  const result = await call({ prompt: 'adult fashion photo', qualityMode: 'quality', resolution: '2k', dollReferenceImageUri: 'data:image/jpeg;base64,aW1hZ2U=' });
  assert.equal(result.code, 200);
  assert.match(result.value.uri, /^data:image/);
  assert.match(calls[0].url, /images\/edits$/);
  assert.equal(calls[0].body.resolution, '1k');
  assert.equal(calls[0].body.n, 1);
  assert.equal(calls[0].body.model, 'grok-imagine-image-quality');
  global.fetch = async () => { calls.push({}); return { ok: false, status: 429, json: async () => ({ error: 'sensitive upstream detail' }) }; };
  assert.equal((await call({ prompt: 'adult fashion photo' })).code, 429);
  assert.equal(calls.length, 2, 'No automatic paid retries');
  console.log('Generation validation, reference routing, fixed cost settings, and no retries passed.');
})().catch(e => { console.error(e); process.exitCode = 1; });
