const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), http = require('http');
const X = require('../server/extract');
const { SOURCES, CHAINS } = require('../server/sources');

const regDomain = (u) => new URL(u).hostname.split('.').slice(-2).join('.');

/* ---- sources: official chain pages only ---- */
test('every source is an official page on the chain\'s own domain (no roundups/aggregators)', () => {
  assert.ok(SOURCES.length >= 20);
  for (const s of SOURCES) {
    assert.strictEqual(s.kind, 'official', s.url);
    assert.ok(CHAINS[s.chain], 'real chain key: ' + s.chain);
    assert.strictEqual(regDomain(s.url), regDomain(CHAINS[s.chain].order), s.url + ' is not on ' + s.chain + "'s own domain");
  }
  const all = JSON.stringify(SOURCES);
  for (const bad of ['mealslash', 'fastfoodpost', 'slickdeals', 'retailmenot', 'groupon', "'*'"]) assert.ok(all.indexOf(bad) < 0, bad);
});
test('the committed snapshot has only official deals from official chain pages', () => {
  const snap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'site', 'data', 'deals-snapshot.json'), 'utf8'));
  assert.ok(snap.deals.length > 0 && snap.count === snap.deals.length);
  const ok = {}; SOURCES.forEach(s => { ok[s.url] = s.chain; });
  for (const d of snap.deals) { assert.strictEqual(d.sourceKind, 'official', d.id); assert.strictEqual(ok[d.sourceUrl], d.chainKey, d.id + ' <- ' + d.sourceUrl); }
});
test('the prompt only ever describes an official chain page', () => {
  const p = X.buildPrompt({ url: 'https://www.popeyes.com/offers', text: 'x' }, { chain: 'popeyes', kind: 'official' }, '2026-12-15');
  assert.ok(/official site of Popeyes/.test(p) && !/roundup/i.test(p));
});

/* ---- provider switch ---- */
function withEnv(env, fn) {
  const keys = Object.keys(env), old = {}; keys.forEach(k => { old[k] = process.env[k]; if (env[k] == null) delete process.env[k]; else process.env[k] = env[k]; });
  const restore = () => keys.forEach(k => { if (old[k] == null) delete process.env[k]; else process.env[k] = old[k]; });
  let r; try { r = fn(); } catch (e) { restore(); throw e; }
  return r && r.then ? r.then(v => { restore(); return v; }, e => { restore(); throw e; }) : (restore(), r);
}
test('provider defaults to gemini, switches to xai, rejects unknown values', () => {
  withEnv({ AI_PROVIDER: undefined }, () => { assert.strictEqual(X.getProvider(), 'gemini'); assert.strictEqual(X.keyEnvName(), 'GEMINI_API_KEY'); });
  withEnv({ AI_PROVIDER: 'XAI' }, () => { assert.strictEqual(X.getProvider(), 'xai'); assert.strictEqual(X.keyEnvName(), 'XAI_API_KEY'); });
  withEnv({ AI_PROVIDER: 'openai' }, () => assert.throws(() => X.getProvider(), /Unknown AI_PROVIDER/));
  assert.strictEqual(require('../app.config.json').AI_PROVIDER, 'gemini', 'Gemini stays the default until an xAI key exists');
  assert.strictEqual(require('../app.config.json').XAI_MODEL, 'grok-4.3');
});
test('missing keys fail with the right secret name', async () => {
  await withEnv({ AI_PROVIDER: 'xai', XAI_API_KEY: undefined }, () => assert.rejects(X.callAI('p'), /XAI_API_KEY not set/));
  await withEnv({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: undefined }, () => assert.rejects(X.callAI('p'), /GEMINI_API_KEY not set/));
});
test('DEAL_SCHEMA matches what validateDeal reads and is strict', () => {
  const item = X.DEAL_SCHEMA.properties.deals.items;
  assert.deepStrictEqual(item.required.slice().sort(), Object.keys(item.properties).sort());
  assert.strictEqual(item.additionalProperties, false);
  assert.ok(item.properties.categories.items.enum.indexOf('pizza') >= 0 && item.properties.deal_type.enum.indexOf('loyalty') >= 0);
});

function mock(handler) {
  return new Promise(res => { const hits = []; const s = http.createServer((req, rsp) => { let b = ''; req.on('data', c => b += c); req.on('end', () => { hits.push({ url: req.url, auth: req.headers.authorization, body: b ? JSON.parse(b) : null }); handler(hits.length, hits[hits.length - 1], rsp); }); }); s.listen(0, () => res({ s, hits, base: 'http://127.0.0.1:' + s.address().port + '/v1' })); });
}
const GOOD = { deals: [{ chain: 'Popeyes', item: '12 for $12', description: 'x', price: 12, original_price: null, deal_type: 'limited', code: null, loyalty_required: false, expires: null, terms: null, categories: ['chicken'], evidence: '12 for $12* 12 Piece Wings or 12 Piece Tenders' }] };
const PAGE = 'LIMITED TIME 12 for $12* 12 Piece Wings or 12 Piece Tenders.';

test('xAI: OpenAI-compatible request (bearer key, json_schema structured output, reasoning off) and parsed result feeds validateDeal', async () => {
  const m = await mock((n, h, rsp) => { rsp.setHeader('content-type', 'application/json'); rsp.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: JSON.stringify(GOOD) } }], usage: { prompt_tokens: 900, completion_tokens: 80 } })); });
  try {
    const out = await withEnv({ AI_PROVIDER: 'xai', XAI_API_KEY: 'test-key', XAI_BASE_URL: m.base }, () => X.callAI('PROMPT'));
    assert.strictEqual(m.hits.length, 1);
    const h = m.hits[0];
    assert.strictEqual(h.url, '/v1/chat/completions'); assert.strictEqual(h.auth, 'Bearer test-key');
    assert.strictEqual(h.body.model, 'grok-4.3'); assert.strictEqual(h.body.reasoning_effort, 'none'); assert.strictEqual(h.body.temperature, 0);
    assert.strictEqual(h.body.messages[0].content, 'PROMPT');
    assert.strictEqual(h.body.response_format.type, 'json_schema'); assert.strictEqual(h.body.response_format.json_schema.strict, true);
    assert.deepStrictEqual(h.body.response_format.json_schema.schema, X.DEAL_SCHEMA);
    const deals = X.parseModelJSON(out);
    assert.strictEqual(deals.length, 1);
    const v = X.validateDeal(deals[0], { url: 'https://www.popeyes.com/offers', kind: 'official', chain: 'popeyes', fetchedAt: '2026-12-15T15:00:00Z', pageText: PAGE, now: '2026-12-15T12:00:00' });
    assert.ok(v.deal && v.deal.price === 12 && v.deal.sourceKind === 'official', JSON.stringify(v));
  } finally { m.s.close(); }
});
test('xAI: a 400 on reasoning_effort retries once without it; auth errors fail fast without leaking the key', async () => {
  const m = await mock((n, h, rsp) => { rsp.setHeader('content-type', 'application/json'); if (h.body.reasoning_effort) { rsp.statusCode = 400; rsp.end(JSON.stringify({ error: { message: 'reasoning_effort unsupported' } })); } else rsp.end(JSON.stringify({ choices: [{ message: { content: '{"deals":[]}' } }] })); });
  const bad = await mock((n, h, rsp) => { rsp.statusCode = 401; rsp.setHeader('content-type', 'application/json'); rsp.end(JSON.stringify({ error: { message: 'bad key' } })); });
  try {
    const out = await withEnv({ AI_PROVIDER: 'xai', XAI_API_KEY: 'secret-key-123', XAI_BASE_URL: m.base }, () => X.callAI('p'));
    assert.strictEqual(out, '{"deals":[]}'); assert.strictEqual(m.hits.length, 2); assert.ok(!('reasoning_effort' in m.hits[1].body));
    await withEnv({ AI_PROVIDER: 'xai', XAI_API_KEY: 'secret-key-123', XAI_BASE_URL: bad.base }, () => assert.rejects(X.callAI('p'), (e) => /xAI failed.*401/.test(e.message) && e.message.indexOf('secret-key-123') < 0));
    assert.strictEqual(bad.hits.length, 1, 'a 401 is not retried');
  } finally { m.s.close(); bad.s.close(); }
});
test('GitHub Action supports both providers and no roundup sources', () => {
  const p = ['.github/workflows/refresh-deals.yml', '../.github/workflows/refresh-deals.yml'].map(f => path.join(__dirname, '..', f)).find(f => fs.existsSync(f));
  if (!p) return; // workflow lives in the repo root of the Pages clone, not always next to the source copy
  const y = fs.readFileSync(p, 'utf8');
  assert.ok(/XAI_API_KEY/.test(y) && /GEMINI_API_KEY/.test(y) && /AI_PROVIDER/.test(y));
  assert.ok(!/mealslash|fastfoodpost/i.test(y));
});
