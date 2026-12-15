/* AI extraction (Gemini) + strict validation. Nothing is kept unless the page text backs it up. */
const { CHAINS, chainFromName, norm } = require('./sources');
const CFG = require('../app.config.json');
const CATS = ['wings', 'tacos', 'burgers', 'pizza', 'breakfast', 'coffee', 'healthy', 'chicken', 'subs', 'asian', 'dessert'];
const TYPES = ['code', 'loyalty', 'limited', 'value'];
const MODELS = (process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : []).concat(['gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-3.1-flash-lite']);
const MODEL = MODELS[0];
function escRe(s) { return String(s).replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&'); }

function buildPrompt(page, source, today) {
  const chainList = Object.keys(CHAINS).map(k => CHAINS[k].name).join(', ');
  return [
    'You extract CURRENT restaurant deals from a web page. Today is ' + today + '.',
    'Source URL: ' + page.url + ' (' + (source.kind === 'official' ? 'official site of ' + (CHAINS[source.chain] ? CHAINS[source.chain].name : 'a chain') : 'public deals roundup covering many chains') + ').',
    'Only include deals from these chains: ' + chainList + '.',
    'Rules: use ONLY facts written in the page text. Do not guess prices, codes or dates. If a field is not stated, use null.',
    'A coupon/promo code must be copied exactly as printed; if none is printed, code = null.',
    'deal_type: "code" (promo code), "loyalty" (requires rewards/app signup or points), "limited" (limited-time price/BOGO/discount), "value" (everyday value menu price).',
    'expires: YYYY-MM-DD if a specific end date is printed (assume year ' + today.slice(0, 4) + ', or next year if that month already passed), else null. Skip deals clearly already ended.',
    'evidence: a SHORT verbatim quote (5-25 words) copied character-for-character from the page that proves the deal.',
    'item: a short customer-facing title of the deal, e.g. "$5 off orders of $30+" or "20 bone-in wings + fries for $21.99". description: one sentence.',
    'categories: pick 1-2 from ' + CATS.join(', ') + '.',
    'Return JSON: {"deals":[{"chain":"","item":"","description":"","price":number|null,"original_price":number|null,"deal_type":"","code":null,"loyalty_required":boolean,"expires":null,"terms":"","categories":[],"evidence":""}]}. Return {"deals":[]} if there are none.',
    '--- PAGE TEXT START ---', String(page.text || '').slice(0, 45000), '--- PAGE TEXT END ---'
  ].join('\n');
}

async function callGemini(prompt, key) {
  key = key || process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY not set');
  const errors = [];
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
          signal: AbortSignal.timeout(120000)
        });
        if (r.status === 429 || r.status >= 500) { errors.push(model + ' ' + r.status); await new Promise(s => setTimeout(s, 3000 * (attempt + 1))); continue; }
        const j = await r.json();
        if (!r.ok) { errors.push(model + ' ' + r.status); break; }
        const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
        callGemini.lastModel = model;
        return parts.map(p => p.text || '').join('');
      } catch (e) { errors.push(model + ' ' + e.message); break; }
    }
  }
  throw new Error('Gemini failed: ' + errors.join('; ').slice(0, 200));
}

// Tolerant JSON parsing of model output (code fences, leading prose, bare arrays)
function parseModelJSON(text) {
  if (text == null) return [];
  const fence = String.fromCharCode(96, 96, 96);
  let s = String(text).trim();
  if (s.indexOf(fence) === 0) s = s.replace(/^\S*\s*/, '');
  if (s.lastIndexOf(fence) >= 0 && s.lastIndexOf(fence) === s.length - 3) s = s.slice(0, -3);
  s = s.trim();
  let j;
  try { j = JSON.parse(s); } catch (e) {
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    const a2 = s.indexOf('['), b2 = s.lastIndexOf(']');
    try { j = JSON.parse(a >= 0 && b > a && (a2 < 0 || a < a2) ? s.slice(a, b + 1) : s.slice(a2, b2 + 1)); } catch (e2) { return []; }
  }
  if (Array.isArray(j)) return j.filter(x => x && typeof x === 'object');
  if (j && Array.isArray(j.deals)) return j.deals.filter(x => x && typeof x === 'object');
  return [];
}

function squash(s) { return norm(s).replace(/[^a-z0-9$%.]+/g, ' ').trim(); }
function textHas(pageText, snippet) {
  if (!snippet) return false;
  const p = squash(pageText), s = squash(snippet);
  if (s.length < 6) return false;
  if (p.indexOf(s) >= 0) return true;
  const words = s.split(' ').filter(w => w.length > 2);
  if (words.length < 4) return false;
  return words.filter(w => p.indexOf(w) >= 0).length / words.length >= 0.85;
}
function priceInText(pageText, n) {
  if (n == null || isNaN(n)) return false;
  const t = String(pageText);
  const forms = [n.toFixed(2)];
  if (n % 1 === 0) forms.push(String(Math.round(n)));
  return forms.some(f => new RegExp('\\$\\s?' + escRe(f) + '(?![0-9])').test(t) || (f.indexOf('.') > 0 && new RegExp('(^|[^0-9.])' + escRe(f) + '(?![0-9])').test(t)));
}
function num(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.]/g, ''));
  return isFinite(n) && n >= 0 && n < 500 ? Math.round(n * 100) / 100 : null;
}
function isoDate(v) {
  if (!v) return null;
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return isNaN(d.getTime()) || d.getMonth() !== +m[2] - 1 ? null : m[0];
}
function slug(s) { return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48); }

/* Validate + normalise one raw AI deal against the page it came from. Returns { deal } or { reject } */
function validateDeal(raw, ctx) {
  if (!ctx || !ctx.url) return { reject: 'missing source url' };
  if (!ctx.fetchedAt) return { reject: 'missing fetched date' };
  if (!raw || typeof raw !== 'object') return { reject: 'not an object' };
  const chainKey = ctx.chain && ctx.chain !== '*' ? (chainFromName(raw.chain) || ctx.chain) : chainFromName(raw.chain);
  if (!chainKey || !CHAINS[chainKey]) return { reject: 'unsupported chain: ' + raw.chain };
  if (ctx.chain && ctx.chain !== '*' && chainKey !== ctx.chain) return { reject: 'other chain on official page' };
  const item = String(raw.item || '').trim();
  if (item.length < 3) return { reject: 'no item' };
  if (isMechanic(item)) return { reject: 'program mechanic, not a deal' };
  if (!textHas(ctx.pageText, raw.evidence) && !textHas(ctx.pageText, item)) return { reject: 'evidence not found on page' };
  const now = ctx.now ? new Date(ctx.now) : new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const expires = isoDate(raw.expires);
  if (expires && new Date(expires + 'T23:59:59') < today) return { reject: 'expired ' + expires };
  let code = raw.code ? String(raw.code).trim() : null;
  if (code && !(code.length >= 3 && new RegExp('(^|[^A-Za-z0-9])' + escRe(code) + '([^A-Za-z0-9]|$)', 'i').test(ctx.pageText))) code = null; // only codes printed on the page
  let price = num(raw.price), was = num(raw.original_price);
  if (price != null && price > 0 && !priceInText(ctx.pageText, price)) price = null;
  if (was != null && !priceInText(ctx.pageText, was)) was = null;
  if (was != null && price != null && was <= price) was = null;
  let type = TYPES.indexOf(raw.deal_type) >= 0 ? raw.deal_type : (raw.loyalty_required ? 'loyalty' : 'limited');
  if (type === 'code' && !code) type = raw.loyalty_required ? 'loyalty' : 'limited';
  if (code) type = 'code';
  let cats = (Array.isArray(raw.categories) ? raw.categories : []).map(c => String(c).toLowerCase()).filter(c => CATS.indexOf(c) >= 0);
  if (!cats.length) cats = CHAINS[chainKey].cats.slice(0, 1);
  const c = CHAINS[chainKey];
  const deal = {
    id: chainKey + '-' + slug(item),
    chainKey, chain: c.name, item: item.slice(0, 120),
    desc: raw.description ? String(raw.description).slice(0, 240) : '',
    cats: cats.slice(0, 2), tags: [], type, price, was, code,
    loyaltyRequired: !!raw.loyalty_required,
    expires, terms: raw.terms ? String(raw.terms).slice(0, 300) : '',
    evidence: raw.evidence ? String(raw.evidence).slice(0, 200) : '',
    sourceUrl: ctx.url, sourceKind: ctx.kind === 'official' ? 'official' : 'reported',
    fetchedAt: ctx.fetchedAt, lastSeen: ctx.fetchedAt, pickup: true, delivery: !!(c.links.doordash || c.links.ubereats),
    links: c.links, app: c.app, real: true
  };
  if (deal.type === 'loyalty') deal.loyaltyStrength = /free/i.test(item + ' ' + deal.desc) ? 0.8 : 0.6;
  if (deal.type === 'loyalty' && price == null && /free/i.test(item)) deal.price = 0;
  const unit = (item + ' ' + deal.desc).match(/(\d{1,3})\s*-?\s*(?:pc|piece|ct|count)?\.?\s*(?:boneless\s+|bone-in\s+|classic\s+)?(wings?|nuggets?|tenders?|strips?|tacos?|donuts?|cookies?)\b/i);
  if (unit && deal.price) deal.unit = { n: +unit[1], kind: unit[2].toLowerCase().replace(/s$/, '').replace('strip', 'tender') };
  return { deal };
}
// Loyalty-program mechanics (earn rates, points redemptions) are not deals someone can use today
function isMechanic(item) {
  return /\d[\d,]*\s*(points?|stars?)\b|points? per|per \$1 spent|bonus stars|^(?!free)[\w' ]*\brewards?$/i.test(String(item || '').trim());
}
function isOfficial(deal, now, days) {
  days = days || CFG.VERIFIED_DAYS || 14;
  if (!deal || deal.sourceKind !== 'official' || !deal.lastSeen) return false;
  return (new Date(now || Date.now()) - new Date(deal.lastSeen)) / 86400000 <= days;
}
// Merge a new run into the previous list: refresh lastSeen, drop expired/stale, official wins on duplicate ids
function mergeDeals(prev, fresh, now) {
  const map = {};
  // A source that was re-read replaces its old deals (titles can change between runs; gone = gone)
  const reread = {}; (fresh || []).forEach(d => { reread[d.sourceUrl] = 1; });
  (prev || []).forEach(d => { if (!reread[d.sourceUrl]) map[d.id] = d; else map[d.id] = Object.assign({ _old: true }, d); });
  (fresh || []).forEach(d => {
    const old = map[d.id];
    if (!old || old._old || d.sourceKind === 'official' || old.sourceKind !== 'official') { map[d.id] = Object.assign({}, old || {}, d, { firstSeen: (old && old.firstSeen) || d.fetchedAt }); delete map[d.id]._old; }
    else old.lastSeenReported = d.fetchedAt;
  });
  const today = new Date(now || Date.now()); today.setHours(0, 0, 0, 0);
  return Object.keys(map).map(k => map[k]).filter(d => {
    if (d._old) return false;
    if (isMechanic(d.item)) return false;
    if (d.expires && new Date(d.expires + 'T23:59:59') < today) return false;
    return (today - new Date(d.lastSeen)) / 86400000 <= 21;
  });
}
module.exports = { isMechanic, buildPrompt, callGemini, parseModelJSON, validateDeal, textHas, priceInText, isOfficial, mergeDeals, isoDate, CATS, MODEL };
