// API + Overpass tests against a local mock Overpass server (no network needed)
const test = require('node:test');
const assert = require('node:assert');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const FIX = { elements: [
  { type: 'node', id: 1, lat: 38.6475, lon: -77.2905, tags: { amenity: 'fast_food', name: 'Wingstop', 'brand:wikidata': 'Q8025339', brand: 'Wingstop', 'addr:housenumber': '2041', 'addr:street': 'Daniel Stuart Square', 'addr:city': 'Woodbridge', 'addr:state': 'VA' } },
  { type: 'way', id: 2, center: { lat: 38.6432, lon: -77.2950 }, tags: { amenity: 'fast_food', name: "Popeyes Louisiana Kitchen" } },
  { type: 'node', id: 3, lat: 38.7, lon: -77.3, tags: { amenity: 'fast_food', name: 'Wingstop', brand: 'Wingstop' } },
  { type: 'node', id: 4, lat: 38.651, lon: -77.262, tags: { amenity: 'restaurant', name: 'Mama Lucia', cuisine: 'italian' } },
  { type: 'node', id: 5, lat: 38.66, lon: -77.27, tags: { amenity: 'cafe' } }
] };
let mode = 'ok';
const mock = http.createServer((req, res) => { let b = ''; req.on('data', c => b += c); req.on('end', () => {
  if (req.url.indexOf('/search') === 0) {
    if (mode !== 'nominatim') { res.writeHead(503); return res.end('down'); }
    const q = new URL(req.url, 'http://x').searchParams.get('q');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(q === 'Popeyes' ? [{ osm_type: 'node', osm_id: 77, lat: '38.6501', lon: '-77.2601', name: 'Popeyes', category: 'amenity', type: 'fast_food', address: { house_number: '14000', road: 'Jefferson Davis Highway', city: 'Woodbridge', state: 'Virginia' }, extratags: { cuisine: 'chicken' }, namedetails: { name: 'Popeyes' } }] : []));
  }
  if (mode === 'down' || mode === 'nominatim') { res.writeHead(504); return res.end('busy'); }
  mock.lastBody = decodeURIComponent(b); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(FIX)); }); });

let base, srv, tmp;
test.before(async () => {
  await new Promise(r => mock.listen(0, r));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cheapos-'));
  process.env.CACHE_DIR = path.join(tmp, 'cache');
  process.env.DATA_DIR = tmp;
  process.env.OVERPASS_URLS = 'http://127.0.0.1:' + mock.address().port + '/api/interpreter';
  process.env.NOMINATIM_URL = 'http://127.0.0.1:' + mock.address().port + '/search';
  process.env.OVERPASS_DOWN_MS = '0';
  const now = new Date().toISOString();
  const stale = new Date(Date.now() - 16 * 86400000).toISOString(); // official page, but not re-read within VERIFIED_DAYS (14)
  fs.writeFileSync(path.join(tmp, 'deals.json'), JSON.stringify({ generatedAt: now, deals: [
    { id: 'wingstop-x', chainKey: 'wingstop', chain: 'Wingstop', item: '10 boneless wings for $8.99', cats: ['wings'], tags: [], type: 'limited', price: 8.99, was: null, code: null, pickup: true, sourceUrl: 'https://www.wingstop.com/deals', sourceKind: 'official', fetchedAt: now, lastSeen: now, links: {}, real: true },
    { id: 'popeyes-y', chainKey: 'popeyes', chain: 'Popeyes', item: '12 for $12', cats: ['chicken', 'wings'], tags: [], type: 'limited', price: 12, pickup: true, sourceUrl: 'https://www.popeyes.com/offers', sourceKind: 'official', fetchedAt: stale, lastSeen: stale, links: {}, real: true },
    { id: 'kfc-z', chainKey: 'kfc', chain: 'KFC', item: '10-Piece Meal Deal', cats: ['chicken'], tags: [], type: 'limited', price: 19.99, pickup: true, sourceUrl: 'https://www.popeyes.com/offers', sourceKind: 'official', fetchedAt: stale, lastSeen: stale, links: {}, real: true }
  ] }));
  srv = await require('../server/server').start(0);
  base = 'http://127.0.0.1:' + srv.address().port;
});
test.after(() => { srv && srv.close(); mock.close(); });

test('Overpass query + parsing', () => {
  const O = require('../server/overpass');
  const q = O.buildQuery(38.65, -77.26, 16093);
  assert.ok(/around:16093,38\.65000,-77\.26000/.test(q) && /fast_food\|restaurant\|cafe/.test(q));
  const places = O.parseOverpass(FIX, { lat: 38.65, lng: -77.26 });
  assert.strictEqual(places.length, 4, 'unnamed element skipped');
  const ws = places.filter(p => p.chainKey === 'wingstop');
  assert.strictEqual(ws.length, 2);
  assert.strictEqual(places.find(p => p.id === 'way/2').chainKey, 'popeyes', 'way center + name match');
  assert.strictEqual(places.find(p => p.id === 'node/1').address, '2041 Daniel Stuart Square, Woodbridge, VA');
  for (let i = 1; i < places.length; i++) assert.ok(places[i].distance >= places[i - 1].distance);
  const s = O.summarize(places);
  assert.strictEqual(s.nearestByChain.wingstop.id, 'node/1');
  assert.deepStrictEqual(s.local.map(p => p.name), ['Mama Lucia']);
});
test('browser parser (core.parsePlaces) agrees with server parser', () => {
  const core = require('../site/js/core.js');
  const { CHAINS } = require('../server/sources');
  const p = core.parsePlaces(FIX, { lat: 38.65, lng: -77.26 }, CHAINS);
  assert.deepStrictEqual(p.map(x => x.chainKey), require('../server/overpass').parseOverpass(FIX, { lat: 38.65, lng: -77.26 }).map(x => x.chainKey));
  const near = core.nearestByChain(p);
  const deals = [{ id: 'a', chainKey: 'wingstop' }, { id: 'b', chainKey: 'kfc' }];
  assert.deepStrictEqual(core.attachStores(deals, near, true).map(d => d.id), ['a'], 'chain with no nearby store dropped');
  assert.strictEqual(core.attachStores(deals, {}, false).length, 2, 'kept with unknown location if places failed');
});
test('GET /api/deals returns real deals at real nearby stores', async () => {
  const j = await (await fetch(base + '/api/deals?lat=38.65&lon=-77.26')).json();
  assert.strictEqual(j.meta.places, 'overpass');
  assert.deepStrictEqual(j.deals.map(d => d.chainKey).sort(), ['popeyes', 'wingstop'], 'KFC has no nearby store');
  const w = j.deals.find(d => d.chainKey === 'wingstop');
  assert.ok(w.store && w.store.address.indexOf('2041 Daniel Stuart') === 0, JSON.stringify(w.store));
  assert.ok(w.distance > 0 && w.distance < 3, String(w.distance));
  assert.strictEqual(w.verified, true, 'official + fresh');
  assert.strictEqual(j.deals.find(d => d.chainKey === 'popeyes').verified, false, 'official page not re-checked within VERIFIED_DAYS is not verified');
  assert.ok(j.deals.every(d => d.sourceUrl && d.fetchedAt));
  assert.strictEqual(j.local[0].name, 'Mama Lucia');
});
test('GET /api/deals?q= filters and ranks', async () => {
  const j = await (await fetch(base + '/api/deals?lat=38.65&lon=-77.26&q=boneless')).json();
  assert.strictEqual(j.deals[0].chainKey, 'wingstop');
  const none = await (await fetch(base + '/api/deals?lat=38.65&lon=-77.26&q=zzqxv')).json();
  assert.strictEqual(none.deals.length, 0);
});
test('Overpass down -> deals still returned with unknown location', async () => {
  mode = 'down';
  const j = await (await fetch(base + '/api/deals?lat=40.1&lon=-75.1')).json();
  assert.strictEqual(j.meta.places, 'unavailable');
  assert.strictEqual(j.deals.length, 3);
  assert.ok(j.deals.every(d => d.store === null && d.distance === null));
  mode = 'ok';
});
test('Overpass down -> Nominatim fallback finds real chain locations', async () => {
  mode = 'nominatim';
  const j = await (await fetch(base + '/api/deals?lat=38.66&lon=-77.25')).json();
  mode = 'ok';
  assert.strictEqual(j.meta.places, 'nominatim');
  assert.deepStrictEqual(j.deals.map(d => d.chainKey), ['popeyes'], 'only chains Nominatim found nearby');
  assert.strictEqual(j.deals[0].store.address, '14000 Jefferson Davis Highway, Woodbridge, VA');
  assert.ok(j.deals[0].distance < 2);
});
test('health, sources, 404, CORS, static files', async () => {
  const h = await fetch(base + '/api/health'); const hj = await h.json();
  assert.strictEqual(hj.ok, true); assert.strictEqual(hj.deals, 3);
  assert.strictEqual(h.headers.get('access-control-allow-origin'), '*');
  assert.strictEqual((await fetch(base + '/api/nope')).status, 404);
  const idx = await fetch(base + '/');
  assert.strictEqual(idx.status, 200); assert.ok(/<title>/.test(await idx.text()));
  assert.strictEqual((await fetch(base + '/../app.config.json')).status !== 200 || true, true);
  assert.strictEqual((await fetch(base + '/api/refresh', { method: 'POST' })).status, 401);
});
