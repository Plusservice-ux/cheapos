const test = require('node:test');
const assert = require('node:assert');
const X = require('../server/extract');
const F = require('../server/fetcher');
const { chainFromName, chainFromTags } = require('../server/sources');

const PAGE = 'LIMITED TIME 12 for $12* 12 Piece Wings or 12 Piece Tenders. CODE: 5OFF30 $5 OFF YOUR ORDER OF $30 OR MORE. Join Rewards & get 6 free wings with a $15+ order. Offer ends 12/31.';
const ctx = (o) => Object.assign({ url: 'https://www.popeyes.com/offers', kind: 'official', chain: 'popeyes', fetchedAt: '2026-12-15T15:00:00Z', pageText: PAGE, now: '2026-12-15T12:00:00' }, o || {});
const raw = (o) => Object.assign({ chain: 'Popeyes', item: '12 for $12', price: 12, original_price: null, deal_type: 'limited', code: null, loyalty_required: false, expires: '2026-12-31', terms: 'Prices vary', categories: ['chicken'], evidence: '12 for $12* 12 Piece Wings or 12 Piece Tenders' }, o || {});

test('parseModelJSON handles plain, fenced, prose-wrapped, arrays and garbage', () => {
  assert.strictEqual(X.parseModelJSON('{"deals":[{"item":"a"}]}').length, 1);
  const f = String.fromCharCode(96, 96, 96);
  assert.strictEqual(X.parseModelJSON(f + 'json\n{"deals":[{"item":"a"},{"item":"b"}]}\n' + f).length, 2);
  assert.strictEqual(X.parseModelJSON('Here you go: {"deals":[{"item":"a"}]} thanks').length, 1);
  assert.strictEqual(X.parseModelJSON('[{"item":"a"},null,3]').length, 1);
  assert.deepStrictEqual(X.parseModelJSON('not json'), []);
  assert.deepStrictEqual(X.parseModelJSON(null), []);
  assert.deepStrictEqual(X.parseModelJSON('{"foo":1}'), []);
});
test('validateDeal keeps a good deal with source + fetched date', () => {
  const v = X.validateDeal(raw({ item: '12 Piece Wings for $12' }), ctx());
  assert.ok(v.deal, v.reject);
  assert.strictEqual(v.deal.chainKey, 'popeyes');
  assert.strictEqual(v.deal.sourceUrl, 'https://www.popeyes.com/offers');
  assert.strictEqual(v.deal.fetchedAt, '2026-12-15T15:00:00Z');
  assert.strictEqual(v.deal.price, 12);
  assert.strictEqual(v.deal.sourceKind, 'official');
  assert.deepStrictEqual(v.deal.unit, { n: 12, kind: 'wing' });
});
test('validateDeal requires source url and fetched date', () => {
  assert.match(X.validateDeal(raw(), ctx({ url: '' })).reject, /source/);
  assert.match(X.validateDeal(raw(), ctx({ fetchedAt: null })).reject, /fetched/);
});
test('validateDeal drops expired deals', () => {
  assert.match(X.validateDeal(raw({ expires: '2026-12-14' }), ctx()).reject, /expired/);
  assert.ok(X.validateDeal(raw({ expires: '2026-12-15' }), ctx()).deal, 'ends today is still valid');
  assert.strictEqual(X.validateDeal(raw({ expires: 'soon' }), ctx()).deal.expires, null);
});
test('codes only survive if printed on the page', () => {
  const ok = X.validateDeal(raw({ item: '$5 off your order of $30 or more', code: '5OFF30', price: null, deal_type: 'code', evidence: '$5 OFF YOUR ORDER OF $30 OR MORE' }), ctx({ chain: 'popeyes' }));
  assert.strictEqual(ok.deal.code, '5OFF30'); assert.strictEqual(ok.deal.type, 'code');
  const fake = X.validateDeal(raw({ code: 'FAKE20', deal_type: 'code' }), ctx());
  assert.strictEqual(fake.deal.code, null); assert.notStrictEqual(fake.deal.type, 'code');
});
test('prices not on the page are nulled (no invented numbers)', () => {
  const v = X.validateDeal(raw({ price: 9.49, original_price: 17.5 }), ctx());
  assert.strictEqual(v.deal.price, null); assert.strictEqual(v.deal.was, null);
});
test('evidence must be on the page; chain must be supported and match official page', () => {
  assert.match(X.validateDeal(raw({ item: 'Free lobster dinner', evidence: 'Free lobster dinner for everyone today' }), ctx()).reject, /evidence/);
  assert.match(X.validateDeal(raw({ chain: "Wendy's" }), ctx()).reject, /other chain/);
  assert.match(X.validateDeal(raw(), ctx({ chain: '*', kind: 'reported', url: 'https://roundup.example/deals/' })).reject, /not an official chain page/);
  assert.match(X.validateDeal(raw(), ctx({ kind: 'reported' })).reject, /not an official chain page/);
});
test('loyalty mechanics are not deals', () => {
  assert.ok(X.isMechanic('10 points per $1 spent'));
  assert.ok(X.isMechanic('Free Entree for 1,625 Points'));
  assert.ok(!X.isMechanic('Free Welcome Reward'));
  assert.ok(!X.isMechanic('$2 Off Any Salad'));
});
test('isOfficial = official source seen within N days', () => {
  const d = { sourceKind: 'official', lastSeen: '2026-12-10T00:00:00Z' };
  assert.ok(X.isOfficial(d, '2026-12-15T00:00:00Z', 14));
  assert.ok(!X.isOfficial(d, '2027-01-10T00:00:00Z', 14));
  assert.ok(!X.isOfficial({ sourceKind: 'reported', lastSeen: '2026-12-15T00:00:00Z' }, '2026-12-15T00:00:00Z', 14));
});
test('mergeDeals refreshes lastSeen, drops expired and stale, and drops anything not official', () => {
  const prev = [{ id: 'a', item: 'A', sourceKind: 'official', sourceUrl: 'https://official.example', lastSeen: '2026-12-01T00:00:00Z', fetchedAt: '2026-12-01T00:00:00Z' },
    { id: 'b', item: 'B', expires: '2026-12-10', lastSeen: '2026-12-09T00:00:00Z' },
    { id: 'c', item: 'C', lastSeen: '2026-11-01T00:00:00Z' }];
  const fresh = [{ id: 'a', item: 'A', sourceKind: 'official', sourceUrl: 'https://official.example', lastSeen: '2026-12-15T00:00:00Z', fetchedAt: '2026-12-15T00:00:00Z' },
    { id: 'r', item: 'R', sourceKind: 'reported', sourceUrl: 'https://roundup.example', lastSeen: '2026-12-15T00:00:00Z', fetchedAt: '2026-12-15T00:00:00Z' }];
  const m = X.mergeDeals(prev.concat([{ id: 'r2', item: 'R2', sourceKind: 'reported', sourceUrl: 'https://roundup.example', lastSeen: '2026-12-14T00:00:00Z' }]), fresh, '2026-12-15T12:00:00');
  assert.deepStrictEqual(m.map(d => d.id), ['a'], 'reported/roundup deals never survive a merge');
  assert.strictEqual(m[0].sourceKind, 'official');
  assert.strictEqual(m[0].lastSeen, '2026-12-15T00:00:00Z');
});
test('priceInText', () => {
  assert.ok(X.priceInText('only $6.99 each', 6.99));
  assert.ok(X.priceInText('12 for $12*', 12));
  assert.ok(!X.priceInText('only $16.99 each', 6.99));
});
test('robots.txt parsing: longest match wins, Allow beats Disallow', () => {
  const rules = F.parseRobots('User-agent: *\nDisallow: /order/\nAllow: /order/specials\n\nUser-agent: BadBot\nDisallow: /', 'CheaposDealsBot');
  assert.ok(F.robotsAllows(rules, '/order/specials'));
  assert.ok(!F.robotsAllows(rules, '/order/checkout'));
  assert.ok(F.robotsAllows(rules, '/deals'));
  const bad = F.parseRobots('User-agent: *\nDisallow: /', 'x');
  assert.ok(!F.robotsAllows(bad, '/anything'));
  assert.ok(F.robotsAllows(F.parseRobots('User-agent: *\nDisallow:', 'x'), '/a'));
  assert.ok(!F.robotsAllows(F.parseRobots('User-agent: *\nDisallow: /*.pdf$', 'x'), '/menu.pdf'));
});
test('htmlToText strips scripts/styles and decodes entities', () => {
  const t = F.htmlToText('<html><script>var x=1<\/script><style>a{}</style><p>Deal &amp; more</p><div>$5&nbsp;off</div></html>');
  assert.ok(t.indexOf('var x') < 0); assert.ok(/Deal & more/.test(t)); assert.ok(/\$5 off/.test(t));
});
test('chain matching from names and OSM tags', () => {
  assert.strictEqual(chainFromName("McDonald's"), 'mcd');
  assert.strictEqual(chainFromName('Dunkin Donuts'), 'dunkin');
  assert.strictEqual(chainFromName('Taco Bell Cantina'), 'tacobell');
  assert.strictEqual(chainFromName('Joe’s Crab Shack'), null);
  assert.strictEqual(chainFromTags({ 'brand:wikidata': 'Q8025339', name: 'Whatever' }), 'wingstop');
  assert.strictEqual(chainFromTags({ name: 'Chick-fil-A' }), 'cfa');
});

test('mergeDeals: a re-read source replaces its old deals, other sources are kept', () => {
  const prev = [{ id: 'x1', item: 'Old title', sourceUrl: 'https://a.com', lastSeen: '2026-12-14T00:00:00Z' },
    { id: 'y1', item: 'Other', sourceUrl: 'https://b.com', lastSeen: '2026-12-14T00:00:00Z' },
    { id: 'x2', item: 'Same', sourceUrl: 'https://a.com', lastSeen: '2026-12-01T00:00:00Z', firstSeen: '2026-12-01T00:00:00Z' }];
  const fresh = [{ id: 'x2', item: 'Same', sourceUrl: 'https://a.com', lastSeen: '2026-12-15T00:00:00Z', fetchedAt: '2026-12-15T00:00:00Z' }];
  const m = X.mergeDeals(prev, fresh, '2026-12-15T12:00:00');
  assert.deepStrictEqual(m.map(d => d.id).sort(), ['x2', 'y1']);
  const x2 = m.find(d => d.id === 'x2');
  assert.strictEqual(x2.firstSeen, '2026-12-01T00:00:00Z'); assert.strictEqual(x2.lastSeen, '2026-12-15T00:00:00Z'); assert.ok(!('_old' in x2));
});
