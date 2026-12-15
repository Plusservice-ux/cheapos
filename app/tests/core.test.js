const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../site/js/core.js');
const { DEALS } = require('../site/js/data.js');
const WB = C.WOODBRIDGE;

test('haversine: zero distance', () => {
  assert.strictEqual(C.haversineMiles(WB, WB), 0);
});
test('haversine: Woodbridge to Washington DC ~ 21-23 mi', () => {
  const d = C.haversineMiles(WB, { lat: 38.8951, lng: -77.0364 });
  assert.ok(d > 20 && d < 23, String(d));
});
test('haversine: NYC to LA ~ 2445 mi', () => {
  const d = C.haversineMiles({ lat: 40.7128, lng: -74.006 }, { lat: 34.0522, lng: -118.2437 });
  assert.ok(Math.abs(d - 2445) < 15, String(d));
});
test('haversine is symmetric', () => {
  const a = { lat: 38.57, lng: -77.32 }, b = { lat: 38.68, lng: -77.30 };
  assert.ok(Math.abs(C.haversineMiles(a, b) - C.haversineMiles(b, a)) < 1e-9);
});
test('formatMiles', () => {
  assert.strictEqual(C.formatMiles(0.05), '<0.1 mi');
  assert.strictEqual(C.formatMiles(2.345), '2.3 mi');
  assert.strictEqual(C.formatMiles(14.6), '15 mi');
});

test('search: "wings" finds wing deals first', () => {
  const r = C.rankDeals(DEALS, { query: 'wings', user: WB });
  assert.ok(r.length >= 5);
  r.slice(0, 5).forEach(x => assert.ok(x.deal.cats.includes('wings'), x.deal.item));
});
test('search synonyms: "chicken wings", "boneless", "hot wings"', () => {
  ['chicken wings', 'boneless', 'hot wings'].forEach(q => {
    const r = C.rankDeals(DEALS, { query: q, user: WB });
    assert.ok(r.length > 0, q);
    assert.ok(r[0].deal.cats.includes('wings'), q + ' -> ' + r[0].deal.item);
  });
});
test('search by restaurant name and typo', () => {
  assert.strictEqual(C.rankDeals(DEALS, { query: 'wingstop', user: WB })[0].deal.chain, 'Wingstop');
  assert.ok(C.rankDeals(DEALS, { query: 'chipotle', user: WB }).every(x => x.deal.chain === 'Chipotle' || x.breakdown.relevance.raw < 0.95));
  const typo = C.rankDeals(DEALS, { query: 'pepperonni', user: WB });
  assert.ok(typo.length && typo[0].deal.cats.includes('pizza'), 'typo tolerance');
});
test('search plural/singular: "taco" == "tacos"', () => {
  const a = C.rankDeals(DEALS, { query: 'taco', user: WB }).map(x => x.deal.id).slice(0, 3);
  const b = C.rankDeals(DEALS, { query: 'tacos', user: WB }).map(x => x.deal.id).slice(0, 3);
  assert.ok(a.length && b.length);
  assert.ok(C.rankDeals(DEALS, { query: 'taco', user: WB })[0].deal.cats.includes('tacos'));
});
test('nonsense query returns nothing', () => {
  assert.strictEqual(C.rankDeals(DEALS, { query: 'zzqxv', user: WB }).length, 0);
});
test('queryCategories maps synonyms', () => {
  assert.deepStrictEqual(C.queryCategories('big mac'), ['burgers']);
  assert.ok(C.queryCategories('donuts').includes('dessert'));
  assert.ok(C.queryCategories('latte').includes('coffee'));
});

test('category filter only returns that category', () => {
  C.CATEGORIES.forEach(cat => {
    const r = C.rankDeals(DEALS, { category: cat, user: WB });
    assert.ok(r.length >= 3, cat + ' has ' + r.length);
    r.forEach(x => assert.ok(x.deal.cats.includes(cat)));
  });
});
test('deal type filter', () => {
  ['code', 'loyalty', 'limited', 'value'].forEach(t => {
    const r = C.rankDeals(DEALS, { type: t, user: WB });
    assert.ok(r.length >= 5, t);
    r.forEach(x => assert.strictEqual(x.deal.type, t));
  });
});

test('weights sum to 1 and score = weighted parts + boost', () => {
  const w = C.WEIGHTS;
  assert.ok(Math.abs(w.relevance + w.value + w.proximity + w.pickupCode - 1) < 1e-9);
  assert.strictEqual(w.relevance, 0.4); assert.strictEqual(w.value, 0.3);
  assert.strictEqual(w.proximity, 0.2); assert.strictEqual(w.pickupCode, 0.1);
  const s = C.scoreDeal(DEALS[0], { query: 'wings', user: WB });
  const b = s.breakdown;
  const sum = b.relevance.raw * .4 + b.value.raw * .3 + b.proximity.raw * .2 + b.pickupCode.raw * .1 + b.boost.points;
  assert.ok(Math.abs(sum - s.score) < 1e-9);
});
test('every component is in 0..1', () => {
  DEALS.forEach(d => {
    const s = C.scoreDeal(d, { query: 'pizza', user: WB });
    ['relevance', 'value', 'proximity', 'pickupCode'].forEach(k => {
      const v = s.breakdown[k].raw; assert.ok(v >= 0 && v <= 1, d.id + ' ' + k + ' ' + v);
    });
  });
});
test('verified code is boosted over identical unverified code', () => {
  const base = { id: 'x', chain: 'X', item: 'Test wings', cats: ['wings'], type: 'code', code: 'A', price: 8, was: 10, pickup: true, loc: WB };
  const v = C.scoreDeal(Object.assign({}, base, { verified: true }), { query: 'wings', user: WB });
  const u = C.scoreDeal(Object.assign({}, base, { verified: false }), { query: 'wings', user: WB });
  assert.ok(v.score > u.score);
  assert.ok(v.breakdown.boost.points > 0);
});
test('strong loyalty gets a boost, weak does not', () => {
  const base = { id: 'y', chain: 'Y', item: 'Free taco', cats: ['tacos'], type: 'loyalty', price: 0, freeValue: 3, pickup: true, loc: WB };
  assert.ok(C.scoreDeal(Object.assign({}, base, { loyaltyStrength: 0.9 }), { user: WB }).breakdown.boost.points > 0);
  assert.strictEqual(C.scoreDeal(Object.assign({}, base, { loyaltyStrength: 0.5 }), { user: WB }).breakdown.boost.points, 0);
});
test('pickup is preferred', () => {
  const base = { id: 'z', chain: 'Z', item: 'Burger', cats: ['burgers'], type: 'value', price: 6, cal: 900, loc: WB };
  assert.ok(C.scoreDeal(Object.assign({}, base, { pickup: true }), { user: WB }).score > C.scoreDeal(Object.assign({}, base, { pickup: false }), { user: WB }).score);
});
test('closer store scores higher, all else equal', () => {
  const near = { id: 'n', chain: 'N', item: 'Pizza', cats: ['pizza'], type: 'value', price: 10, pickup: true, loc: { lat: 38.651, lng: -77.261 } };
  const far = Object.assign({}, near, { id: 'f', loc: { lat: 38.57, lng: -77.33 } });
  assert.ok(C.scoreDeal(near, { user: WB }).score > C.scoreDeal(far, { user: WB }).score);
});
test('value score: bigger savings and better $/wing win', () => {
  const a = C.valueScore({ type: 'code', price: 5, was: 10 });
  const b = C.valueScore({ type: 'code', price: 9, was: 10 });
  assert.ok(a > b);
  const cheap = C.valueScore({ type: 'value', price: 8, unit: { n: 10, kind: 'wing' } });
  const pricey = C.valueScore({ type: 'value', price: 16, unit: { n: 10, kind: 'wing' } });
  assert.ok(cheap > pricey);
  assert.ok(C.valueScore({ type: 'value', price: 5, cal: 1200 }) > C.valueScore({ type: 'value', price: 12, cal: 600 }));
});
test('sort options', () => {
  const near = C.rankDeals(DEALS, { sort: 'nearest', user: WB });
  for (let i = 1; i < near.length; i++) assert.ok(near[i].distance >= near[i - 1].distance - 1e-9);
  const cheap = C.rankDeals(DEALS, { sort: 'cheapest', user: WB });
  for (let i = 1; i < cheap.length; i++) assert.ok((cheap[i].deal.price || 0) >= (cheap[i - 1].deal.price || 0));
  const sav = C.rankDeals(DEALS, { sort: 'savings', user: WB });
  for (let i = 1; i < sav.length; i++) assert.ok(C.savingsAmount(sav[i].deal) <= C.savingsAmount(sav[i - 1].deal) + 1e-9);
  const best = C.rankDeals(DEALS, { sort: 'best', user: WB });
  for (let i = 1; i < best.length; i++) assert.ok(best[i].score <= best[i - 1].score);
});
test('ranking changes with location', () => {
  const dumfries = { lat: 38.567, lng: -77.328 }, lake = { lat: 38.685, lng: -77.31 };
  const a = C.rankDeals(DEALS, { sort: 'nearest', user: dumfries })[0];
  const b = C.rankDeals(DEALS, { sort: 'nearest', user: lake })[0];
  assert.notStrictEqual(a.deal.id, b.deal.id);
  assert.ok(a.store.area.indexOf('Dumfries') >= 0);
});
test('works anywhere: far-away users get sample nearby stores', () => {
  const chicago = { lat: 41.8781, lng: -87.6298 };
  assert.strictEqual(C.isLocal(chicago), false);
  const r = C.rankDeals(DEALS, { query: 'pizza', user: chicago });
  assert.ok(r.length > 3);
  r.forEach(x => { assert.ok(x.store.sample); assert.ok(x.distance >= 0.3 && x.distance <= 6.1, String(x.distance)); });
  // deterministic and same chain = same spot
  const again = C.rankDeals(DEALS, { query: 'pizza', user: chicago });
  assert.deepStrictEqual(r.map(x => x.distance), again.map(x => x.distance));
  const ws = C.rankDeals(DEALS, { query: 'wingstop', user: chicago }).filter(x => x.deal.chain === 'Wingstop');
  assert.ok(ws.length >= 2 && Math.abs(ws[0].distance - ws[1].distance) < 1e-9);
});
test('local users get real-area stores', () => {
  assert.strictEqual(C.isLocal({ lat: 38.75, lng: -77.47 }), true); // Manassas
  const s = C.storeFor(DEALS[0], WB);
  assert.strictEqual(s.sample, false);
});
test('savings helpers', () => {
  assert.strictEqual(C.savingsPct({ type: 'code', price: 7.5, was: 10 }), 25);
  assert.strictEqual(C.savingsAmount({ type: 'loyalty', price: 0, freeValue: 5.65 }), 5.65);
  assert.strictEqual(C.savingsPct({ type: 'loyalty', price: 0, freeValue: 5 }), 100);
  assert.strictEqual(C.savingsPct({ type: 'value', price: 5 }), 0);
});
test('daysLeft', () => {
  assert.strictEqual(C.daysLeft('2026-12-31', '2026-12-15T10:00:00'), 17);
  assert.strictEqual(C.daysLeft(null), null);
});

test('data integrity: 40-60 deals, unique ids, images exist, links https', () => {
  assert.ok(DEALS.length >= 40 && DEALS.length <= 60, String(DEALS.length));
  const ids = new Set();
  DEALS.forEach(d => {
    assert.ok(!ids.has(d.id), 'dup ' + d.id); ids.add(d.id);
    assert.ok(fs.existsSync(path.join(__dirname, '../site/img', d.img + '.jpg')), d.img);
    assert.ok(/^https:\/\//.test(d.links.order), d.id);
    if (d.links.doordash) assert.ok(/^https:\/\/www\.doordash\.com\//.test(d.links.doordash));
    if (d.type === 'code') assert.ok(d.code, d.id + ' missing code');
    assert.ok(d.cats.every(c => C.CATEGORIES.includes(c)), d.id);
    assert.ok(Math.abs(d.loc.lat - 38.65) < 0.2 && Math.abs(d.loc.lng + 77.26) < 0.2, d.id + ' loc');
  });
});

test('real deals: value score reads BOGO, % off, $ off $X and free from text', () => {
  const base = { type: 'limited', price: null };
  assert.ok(C.valueScore(Object.assign({}, base, { item: 'BOGO Boneless wings' })) >= 0.85);
  assert.ok(Math.abs(C.valueScore(Object.assign({}, base, { item: '20% off delivery' })) - 0.4) < 1e-9);
  assert.ok(C.valueScore(Object.assign({}, base, { item: '$5 off your order of $30 or more' })) > 0.3);
  assert.ok(C.valueScore(Object.assign({}, base, { item: 'Free Apple Pie on any purchase' })) >= 0.7);
  assert.strictEqual(C.valueScore(Object.assign({}, base, { item: 'New sauce' })), 0.3);
});
test('real deals: store comes from deal.store, unknown store gives null distance', () => {
  const d = { id: 'r', chain: 'Wingstop', item: 'Wings', cats: ['wings'], type: 'limited', price: 9, pickup: true, store: { lat: 38.66, lng: -77.26, area: '123 Main St' } };
  const s = C.scoreDeal(d, { user: WB });
  assert.ok(s.distance > 0.6 && s.distance < 0.8); assert.strictEqual(s.store.area, '123 Main St');
  const u = C.scoreDeal(Object.assign({}, d, { store: null }), { user: WB });
  assert.strictEqual(u.distance, null); assert.strictEqual(u.breakdown.proximity.raw, 0.3);
  const near = C.rankDeals([Object.assign({}, d, { id: 'u', store: null }), d], { sort: 'nearest', user: WB });
  assert.strictEqual(near[0].deal.id, 'r', 'unknown distance sorts last');
  const cheap = C.rankDeals([Object.assign({}, d, { id: 'np', price: null }), d], { sort: 'cheapest', user: WB });
  assert.strictEqual(cheap[0].deal.id, 'r', 'unknown price sorts last');
});
test('official (verified) without a code still earns source points', () => {
  const d = { id: 'o', chain: 'X', item: 'Deal', cats: ['pizza'], type: 'limited', pickup: true, loc: WB };
  assert.ok(C.pickupCodeScore(Object.assign({}, d, { verified: true })) > C.pickupCodeScore(d));
  assert.ok(C.isOfficial({ sourceKind: 'official', lastSeen: '2026-12-10' }, 14, '2026-12-15'));
});
