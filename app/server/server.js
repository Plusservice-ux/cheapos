#!/usr/bin/env node
/* Cheapos server: static site + JSON API. Zero runtime dependencies (Node 18+).
 *   GET /api/deals?lat=&lon=&q=&radius=&cat=&type=   real deals matched to real nearby locations
 *   GET /api/places?lat=&lon=&radius=                 nearby restaurants from OpenStreetMap
 *   GET /api/health, /api/sources                     status + last pipeline report
 *   POST /api/refresh (header x-refresh-token)        run the pipeline now */
const http = require('http'), fs = require('fs'), path = require('path');
const CFG = require('../app.config.json');
const core = require('../site/js/core.js');
const { CHAINS } = require('./sources');
const { fetchPlaces, summarize } = require('./overpass');
const X = require('./extract');
const SITE = path.join(__dirname, '..', 'site');
const DATA = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const PORT = +process.env.PORT || 8091;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

let dealsCache = { mtime: 0, data: { deals: [] } };
function loadDeals() {
  const f = path.join(DATA, 'deals.json');
  let src = f;
  if (!fs.existsSync(f)) src = path.join(SITE, CFG.SNAPSHOT_PATH);
  try {
    const st = fs.statSync(src);
    if (st.mtimeMs !== dealsCache.mtime) dealsCache = { mtime: st.mtimeMs, data: JSON.parse(fs.readFileSync(src, 'utf8')) };
  } catch (e) {}
  return dealsCache.data;
}
function send(res, code, obj, headers) {
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, headers || {}));
  res.end(JSON.stringify(obj));
}
function num(v, d) { const n = parseFloat(v); return isFinite(n) ? n : d; }

/* Attach the nearest REAL location to each deal. Deals for chains with no location in range are dropped
 * (unless the place lookup failed, then distance is unknown). */
function attachStores(deals, placesRes, user) {
  const ok = placesRes.source !== 'unavailable';
  const near = summarize(placesRes.places).nearestByChain;
  const out = [];
  deals.forEach(d => {
    const p = near[d.chainKey];
    const copy = Object.assign({}, d, { verified: X.isOfficial(d), official: X.isOfficial(d) });
    if (p) copy.store = { lat: p.lat, lng: p.lng, area: p.address || p.name, address: p.address, name: p.name, osm: p.osm, real: true };
    else if (ok) return;
    else copy.store = null;
    out.push(copy);
  });
  return out;
}
function chainKeysOf(data) { const m = {}; (data.deals || []).forEach(d => { if (d.chainKey) m[d.chainKey] = 1; }); return Object.keys(m); }
async function apiDeals(q, res) {
  const lat = num(q.get('lat'), core.WOODBRIDGE.lat), lon = num(q.get('lon') || q.get('lng'), core.WOODBRIDGE.lng);
  const radius = Math.min(num(q.get('radius'), 10), 25);
  const data = loadDeals();
  const placesRes = await fetchPlaces(lat, lon, radius, { chains: chainKeysOf(data) });
  const user = { lat, lng: lon };
  const deals = attachStores(data.deals || [], placesRes, user);
  const ranked = core.rankDeals(deals, { query: q.get('q') || '', category: q.get('cat') || '', type: q.get('type') || 'all', sort: q.get('sort') || 'best', user });
  const sum = summarize(placesRes.places);
  send(res, 200, {
    meta: { app: CFG.APP_NAME, generatedAt: data.generatedAt || null, verifiedDays: CFG.VERIFIED_DAYS, total: (data.deals || []).length, returned: ranked.length,
      user, radiusMi: radius, places: placesRes.source, chainsNearby: Object.keys(sum.nearestByChain).length },
    deals: ranked.map(r => Object.assign({}, r.deal, { distance: r.distance == null ? null : Math.round(r.distance * 100) / 100, score: Math.round(r.score * 1000) / 1000 })),
    local: sum.local.map(p => ({ name: p.name, cuisine: p.cuisine, address: p.address, lat: p.lat, lng: p.lng, distance: p.distance, osm: p.osm }))
  });
}
let refreshing = null;
function refresh() {
  if (!refreshing) refreshing = require('./pipeline').run({ quiet: false }).catch(e => console.error('refresh failed', e)).finally(() => { refreshing = null; });
  return refreshing;
}
function serveStatic(pathname, res) {
  let p = decodeURIComponent(pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.normalize(path.join(SITE, p));
  if (f.indexOf(SITE) !== 0) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': /sw\.js|index\.html|\.json$/.test(f) ? 'no-cache' : 'public, max-age=3600' });
    res.end(buf);
  });
}
function handler(req, res) {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, {}, { 'Access-Control-Allow-Headers': 'content-type,x-refresh-token' });
  if (u.pathname === '/api/deals') return apiDeals(u.searchParams, res).catch(e => send(res, 500, { error: e.message }));
  if (u.pathname === '/api/places') {
    const lat = num(u.searchParams.get('lat'), core.WOODBRIDGE.lat), lon = num(u.searchParams.get('lon'), core.WOODBRIDGE.lng);
    return fetchPlaces(lat, lon, num(u.searchParams.get('radius'), 8), { chains: chainKeysOf(loadDeals()) }).then(r => send(res, 200, { source: r.source, count: r.places.length, places: r.places.slice(0, 300) })).catch(e => send(res, 500, { error: e.message }));
  }
  if (u.pathname === '/api/health') { const d = loadDeals(); return send(res, 200, { ok: true, app: CFG.APP_NAME, deals: (d.deals || []).length, generatedAt: d.generatedAt || null, refreshing: !!refreshing }); }
  if (u.pathname === '/api/sources') { const d = loadDeals(); return send(res, 200, { generatedAt: d.generatedAt, report: d.report || d.blocked || [] }); }
  if (u.pathname === '/api/refresh' && req.method === 'POST') {
    if (!process.env.REFRESH_TOKEN || req.headers['x-refresh-token'] !== process.env.REFRESH_TOKEN) return send(res, 401, { error: 'unauthorized' });
    refresh(); return send(res, 202, { started: true });
  }
  if (u.pathname.indexOf('/api/') === 0) return send(res, 404, { error: 'not found' });
  serveStatic(u.pathname, res);
}
function start(port) {
  const srv = http.createServer(handler);
  return new Promise(r => srv.listen(port == null ? PORT : port, () => r(srv)));
}
module.exports = { handler, start, attachStores, loadDeals };
if (require.main === module) {
  start().then(s => {
    console.log(CFG.APP_NAME + ' on http://localhost:' + s.address().port);
    // warm the location cache for the default area so the first visitor doesn't wait
    if (process.env.WARM_PLACES !== '0') fetchPlaces(core.WOODBRIDGE.lat, core.WOODBRIDGE.lng, 10, { chains: chainKeysOf(loadDeals()), fallbackWaitMs: 120000 }).then(r => console.log('places warm:', r.source, r.places.length)).catch(() => {});
  });
  const hrs = +process.env.REFRESH_EVERY_HOURS || 0;
  if (hrs > 0) { setInterval(refresh, hrs * 3600e3); if (process.env.REFRESH_ON_START === '1') refresh(); }
}
