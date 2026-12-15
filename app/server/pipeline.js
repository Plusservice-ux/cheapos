#!/usr/bin/env node
/* Deals pipeline: fetch each chain's OWN public deal page -> AI extraction (Gemini or xAI Grok, see AI_PROVIDER) -> validation
 * -> data/deals.json + site snapshot. Third-party roundup sites are never read.
 * Usage: node server/pipeline.js [--no-cache] [--only=bww,dominos] [--refilter] */
const fs = require('fs'), path = require('path');
const { SOURCES, CHAINS } = require('./sources');
const { getPage, closeBrowser } = require('./fetcher');
const X = require('./extract');
const CFG = require('../app.config.json');
const DATA = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const SNAP = path.join(__dirname, '..', 'site', CFG.SNAPSHOT_PATH);

function loadDeals() { try { return JSON.parse(fs.readFileSync(path.join(DATA, 'deals.json'), 'utf8')); } catch (e) { return { deals: [] }; } }

async function processSource(src, opts, log) {
  const rep = { url: src.url, chain: src.chain, kind: src.kind };
  const page = await getPage(src.url, { noCache: opts.noCache });
  Object.assign(rep, { status: page.status, via: page.via, chars: page.text.length, blocked: !!page.blocked, reason: page.reason || null });
  if (!page.ok && page.via !== 'cache') { log('  x ' + src.url + ' -> ' + (page.reason || 'failed')); return { rep, deals: [] }; }
  if (page.text.length < 200) { rep.reason = 'page has no readable text'; log('  - ' + src.url + ' thin'); return { rep, deals: [] }; }
  let raw = [];
  try { raw = X.parseModelJSON(await X.callAI(X.buildPrompt(page, src, new Date().toISOString().slice(0, 10)))); }
  catch (e) { rep.reason = 'extraction failed: ' + e.message; log('  ! ' + rep.reason); return { rep, deals: [] }; }
  const ctx = { url: src.url, kind: src.kind, chain: src.chain, fetchedAt: page.fetchedAt, pageText: page.text };
  const deals = [], rejected = {};
  raw.forEach(r => { const v = X.validateDeal(r, ctx); if (v.deal) deals.push(v.deal); else rejected[v.reject.split(':')[0]] = (rejected[v.reject.split(':')[0]] || 0) + 1; });
  Object.assign(rep, { extracted: raw.length, kept: deals.length, rejected });
  log('  + ' + src.url + ' [' + page.via + '] extracted ' + raw.length + ', kept ' + deals.length);
  return { rep, deals };
}

async function run(opts) {
  opts = opts || {};
  const log = opts.quiet ? () => {} : (s) => console.log(s);
  const only = opts.only ? opts.only.split(',') : null;
  const list = SOURCES.filter(s => s.kind === 'official' && CHAINS[s.chain] && (!only || only.indexOf(s.chain) >= 0));
  log('Cheapos pipeline: ' + list.length + ' official chain pages, AI provider: ' + X.getProvider());
  const byHost = {};
  list.forEach(s => { const h = new URL(s.url).host; (byHost[h] = byHost[h] || []).push(s); });
  const hosts = Object.keys(byHost), results = [];
  let i = 0;
  async function worker() { while (i < hosts.length) { const h = hosts[i++]; for (const s of byHost[h]) results.push(await processSource(s, opts, log)); } }
  await Promise.all([worker(), worker(), worker(), worker()]);
  await closeBrowser();
  const fresh = [];
  results.forEach(r => r.deals.forEach(d => fresh.push(d)));
  const prev = loadDeals().deals;
  const merged = X.mergeDeals(prev, fresh);
  const now = new Date().toISOString();
  const prevReport = (loadDeals().report || []).filter(p => !results.some(r => r.rep.url === p.url));
  const out = { app: CFG.APP_NAME, generatedAt: now, verifiedDays: CFG.VERIFIED_DAYS, count: merged.length, deals: merged, report: prevReport.concat(results.map(r => r.rep)) };
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(path.join(DATA, 'deals.json'), JSON.stringify(out, null, 1));
  fs.mkdirSync(path.dirname(SNAP), { recursive: true });
  const chains = {}; Object.keys(CHAINS).forEach(k => { chains[k] = { name: CHAINS[k].name, qid: CHAINS[k].qid, names: CHAINS[k].names }; });
  fs.writeFileSync(SNAP, JSON.stringify({ app: CFG.APP_NAME, generatedAt: now, verifiedDays: CFG.VERIFIED_DAYS, count: merged.length, chains, deals: merged, blocked: out.report.filter(r => r.blocked).map(r => ({ url: r.url, reason: r.reason })) }));
  const byChain = {};
  merged.forEach(d => { byChain[d.chain] = (byChain[d.chain] || 0) + 1; });
  log('Kept ' + merged.length + ' deals: ' + JSON.stringify(byChain));
  if (opts.places !== false) { try { await require('../scripts/places-snapshot').build(38.65, -77.26, 10); } catch (e) { log('places snapshot failed: ' + e.message); } }
  return out;
}
// Re-apply validation rules to the stored deals without fetching (used after rule changes)
function refilter() {
  const cur = loadDeals();
  const merged = X.mergeDeals(cur.deals, [], new Date());
  const officialUrls = {}; SOURCES.forEach(s => { if (s.kind === 'official') officialUrls[s.url] = 1; });
  const report = (cur.report || []).filter(r => officialUrls[r.url]);
  const out = Object.assign({}, cur, { count: merged.length, deals: merged, report });
  fs.writeFileSync(path.join(DATA, 'deals.json'), JSON.stringify(out, null, 1));
  const chains = {}; Object.keys(CHAINS).forEach(k => { chains[k] = { name: CHAINS[k].name, qid: CHAINS[k].qid, names: CHAINS[k].names }; });
  fs.writeFileSync(SNAP, JSON.stringify({ app: CFG.APP_NAME, generatedAt: cur.generatedAt, verifiedDays: CFG.VERIFIED_DAYS, count: merged.length, chains, deals: merged, blocked: report.filter(r => r.blocked).map(r => ({ url: r.url, reason: r.reason })) }));
  return out;
}
module.exports = { run, refilter };
if (require.main === module) {
  const args = process.argv.slice(2);
  const only = (args.find(a => a.indexOf('--only=') === 0) || '').slice(7) || null;
  if (args.indexOf('--refilter') >= 0) { const o = refilter(); console.log('refiltered: ' + o.count + ' deals'); return; }
  run({ noCache: args.indexOf('--no-cache') >= 0, only }).catch(e => { console.error(e); process.exit(1); });
}
