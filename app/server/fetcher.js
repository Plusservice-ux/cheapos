/* Polite fetcher: robots.txt, per-host rate limit, on-disk cache, optional headless render for JS-only pages.
 * Never renders a page whose plain fetch was refused (401/403/429): a block is respected, not bypassed. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const CFG = require('../app.config.json');
const UA = process.env.USER_AGENT || CFG.USER_AGENT;
const CACHE_DIR = process.env.CACHE_DIR || path.join(__dirname, '..', 'data', 'cache');
const PAGE_TTL_MS = (+process.env.PAGE_TTL_HOURS || 6) * 3600e3;
const HOST_GAP_MS = +process.env.HOST_GAP_MS || 3000;
const lastHit = {}, robotsCache = {};

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function hash(s) { return crypto.createHash('sha1').update(s).digest('hex').slice(0, 16); }
function cacheGet(kind, key, ttl) {
  const f = path.join(CACHE_DIR, kind, hash(key) + '.json');
  try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (Date.now() - j.t < ttl) return j.v; } catch (e) {}
  return null;
}
function cacheSet(kind, key, v) {
  const d = path.join(CACHE_DIR, kind); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, hash(key) + '.json'), JSON.stringify({ t: Date.now(), key, v }));
}
async function politeWait(host) {
  const wait = (lastHit[host] || 0) + HOST_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit[host] = Date.now();
}
function escRe(s) { return s.replace(/[.+?^$\{\}()|[\]\\]/g, '\\$&'); }

// ---- robots.txt (longest match wins, Allow beats Disallow on a tie) ----
function parseRobots(txt, ua) {
  const groups = []; let cur = null, lastWasUA = false;
  String(txt || '').split(/\r?\n/).forEach(line => {
    const l = line.replace(/#.*/, '').trim(); if (!l) return;
    const m = l.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) return;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (!lastWasUA) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); lastWasUA = true; return; }
    lastWasUA = false;
    if (!cur) return;
    if (k === 'allow' || k === 'disallow') cur.rules.push({ allow: k === 'allow', path: v });
  });
  const uaL = (ua || '').toLowerCase();
  let g = groups.filter(x => x.agents.some(a => a !== '*' && uaL.indexOf(a) >= 0));
  if (!g.length) g = groups.filter(x => x.agents.indexOf('*') >= 0);
  return g.reduce((a, x) => a.concat(x.rules), []);
}
function robotsAllows(rules, urlPath) {
  let best = null;
  rules.forEach(r => {
    if (!r.path) return; // "Disallow:" (empty) allows all
    let p = r.path, anchored = false;
    if (p.endsWith('$')) { anchored = true; p = p.slice(0, -1); }
    const re = new RegExp('^' + escRe(p).replace(/\\\*/g, '.*').replace(/\*/g, '.*') + (anchored ? '$' : ''));
    if (re.test(urlPath)) {
      if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
    }
  });
  return !best || best.allow;
}
async function isAllowed(url) {
  const u = new URL(url);
  if (!robotsCache[u.origin]) {
    let rules = cacheGet('robots', u.origin, 24 * 3600e3);
    if (!rules) {
      try {
        await politeWait(u.host);
        const r = await fetch(u.origin + '/robots.txt', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
        rules = r.ok ? parseRobots(await r.text(), 'CheaposDealsBot') : [];
      } catch (e) { rules = []; }
      cacheSet('robots', u.origin, rules);
    }
    robotsCache[u.origin] = rules;
  }
  return robotsAllows(robotsCache[u.origin], u.pathname + u.search);
}

function htmlToText(html) {
  return String(html || '')
    .replace(/<(script|style|noscript|svg|template|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|section|article|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n))
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

let browserP = null;
function loadPlaywright() {
  const tries = ['playwright-core', '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core'];
  for (const t of tries) { try { return require(t); } catch (e) {} }
  return null;
}
async function render(url) {
  const pw = loadPlaywright(); if (!pw) return null;
  const exe = process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
  if (!exe) return null;
  if (!browserP) browserP = pw.chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const browser = await browserP;
  const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36 CheaposDealsBot/1.0' });
  const page = await ctx.newPage();
  try {
    const r = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 35000 });
    await page.waitForTimeout(6500);
    const text = await page.evaluate(() => document.body ? document.body.innerText : '');
    return { status: r ? r.status() : 0, text: text.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim() };
  } finally { await ctx.close(); }
}
async function closeBrowser() { if (browserP) { const b = await browserP; await b.close(); browserP = null; } }

/* Returns { url, status, ok, text, via: 'fetch'|'render'|'cache', blocked?, reason?, fetchedAt } */
async function getPage(url, opts) {
  opts = opts || {};
  const cached = !opts.noCache && cacheGet('pages', url, PAGE_TTL_MS);
  if (cached) return Object.assign({}, cached, { via: 'cache' });
  const out = { url, status: 0, ok: false, text: '', via: 'fetch', fetchedAt: new Date().toISOString() };
  if (!(await isAllowed(url))) { out.reason = 'robots.txt disallows'; out.blocked = true; return out; }
  const host = new URL(url).host;
  await politeWait(host);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
    out.status = r.status;
    if (r.status === 401 || r.status === 403 || r.status === 429) { out.blocked = true; out.reason = 'HTTP ' + r.status + ' (blocked; not bypassed)'; return out; }
    if (!r.ok) { out.reason = 'HTTP ' + r.status; return out; }
    out.text = htmlToText(await r.text()); out.ok = true;
  } catch (e) { out.reason = 'fetch failed: ' + ((e.cause && e.cause.code) || e.message); out.blocked = true; return out; }
  if (out.text.length < 1500 && opts.allowRender !== false) {
    try {
      await politeWait(host);
      const rr = await render(url);
      if (rr && rr.status < 400 && rr.text.length > out.text.length) { out.text = rr.text; out.via = 'render'; }
    } catch (e) { out.renderError = e.message; }
  }
  out.text = out.text.slice(0, 60000);
  cacheSet('pages', url, out);
  return out;
}
module.exports = { getPage, isAllowed, parseRobots, robotsAllows, htmlToText, cacheGet, cacheSet, closeBrowser, UA, sleep };
