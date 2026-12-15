/* Cheapos core logic: distance, search, ranking, sample locations.
 * Pure functions, no DOM. Works in browsers (window.BBCore) and Node (module.exports).
 * Written in ES2015-level JS so it runs on older iOS Safari (iOS 12+). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BBCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var WOODBRIDGE = { lat: 38.65, lng: -77.26, label: 'Woodbridge, VA' };
  var LOCAL_RADIUS_MI = 30; // within this distance of Woodbridge we use the real-area sample locations
  var WEIGHTS = { relevance: 0.40, value: 0.30, proximity: 0.20, pickupCode: 0.10 };
  var BOOSTS = { verifiedCode: 0.05, strongLoyalty: 0.03 };

  // ---------- distance ----------
  function toRad(d) { return d * Math.PI / 180; }
  function haversineMiles(a, b) {
    var R = 3958.7613; // earth radius, miles
    var dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  function formatMiles(mi) {
    if (mi == null || isNaN(mi)) return '';
    if (mi < 0.1) return '<0.1 mi';
    if (mi < 10) return mi.toFixed(1) + ' mi';
    return Math.round(mi) + ' mi';
  }

  // ---------- search ----------
  var SYNONYMS = {
    wings: ['wing', 'wings', 'chicken wings', 'boneless', 'bone-in', 'buffalo', 'hot wings', 'drums', 'flats', 'lemon pepper'],
    tacos: ['taco', 'tacos', 'burrito', 'burritos', 'quesadilla', 'mexican', 'nachos', 'crunchwrap', 'bowl'],
    burgers: ['burger', 'burgers', 'cheeseburger', 'hamburger', 'whopper', 'big mac', 'baconator', 'patty', 'fries'],
    pizza: ['pizza', 'pizzas', 'pie', 'pepperoni', 'slice', 'cheese pizza', 'large pizza'],
    breakfast: ['breakfast', 'pancake', 'pancakes', 'egg', 'eggs', 'bacon', 'biscuit', 'hash brown', 'waffle', 'brunch', 'mcmuffin', 'croissant', 'bagel'],
    coffee: ['coffee', 'latte', 'espresso', 'cold brew', 'iced coffee', 'frappuccino', 'cappuccino', 'drink', 'drinks', 'tea', 'refresher'],
    healthy: ['healthy', 'salad', 'salads', 'bowl', 'grain bowl', 'protein', 'low cal', 'veggie', 'vegetarian', 'greens', 'mediterranean'],
    chicken: ['chicken', 'chicken sandwich', 'nuggets', 'tenders', 'strips', 'fingers', 'fried chicken', 'nugs', 'spicy chicken'],
    subs: ['sub', 'subs', 'sandwich', 'sandwiches', 'hoagie', 'hero', 'footlong', 'cheesesteak', 'deli'],
    asian: ['asian', 'chinese', 'orange chicken', 'noodles', 'lo mein', 'fried rice', 'teriyaki', 'chow mein', 'ramen', 'dumplings'],
    dessert: ['dessert', 'desserts', 'sweet', 'cookie', 'cookies', 'donut', 'donuts', 'doughnut', 'ice cream', 'shake', 'blizzard', 'cake', 'pie', 'treat']
  };
  var CATEGORIES = ['wings', 'tacos', 'burgers', 'pizza', 'breakfast', 'coffee', 'healthy', 'chicken', 'subs', 'asian', 'dessert'];

  function normalize(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u2019']/g, '')
      .replace(/[^a-z0-9$%. ]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function singular(w) {
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
    return w;
  }
  // Which categories does a free-text query point at?
  function queryCategories(q) {
    var nq = normalize(q), out = [];
    if (!nq) return out;
    var nqs = nq.split(' ').map(singular).join(' ');
    CATEGORIES.forEach(function (cat) {
      var hit = SYNONYMS[cat].some(function (syn) {
        var ns = singular(normalize(syn));
        return (' ' + nqs + ' ').indexOf(' ' + ns + ' ') >= 0 || (' ' + nq + ' ').indexOf(' ' + normalize(syn) + ' ') >= 0;
      });
      if (hit) out.push(cat);
    });
    return out;
  }
  // Levenshtein distance <= 1 check (typo tolerance) for words >= 5 chars
  function nearWord(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false;
    var i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
  }

  // 0..1 search relevance of a deal for a query and optional category chip
  function relevance(deal, query, category) {
    var nq = normalize(query);
    var catScore = 1;
    if (category) catScore = deal.cats.indexOf(category) >= 0 ? 1 : 0;
    if (!nq) return category ? catScore : 0.6; // neutral when browsing everything
    if (category && catScore === 0) return 0;

    var item = normalize(deal.item), chain = normalize(deal.chain);
    var tags = (deal.tags || []).map(normalize);
    var hay = [item, chain, tags.join(' '), normalize(deal.desc || '')].join(' ');
    var score = 0;

    if (item.indexOf(nq) >= 0) score = Math.max(score, 1);
    if (chain === nq || chain.indexOf(nq) === 0 || chain.replace(/ /g, '').indexOf(nq.replace(/ /g, '')) >= 0) score = Math.max(score, 0.95);
    if (tags.indexOf(nq) >= 0) score = Math.max(score, 0.95);

    var qcats = queryCategories(nq);
    if (qcats.length) {
      var overlap = qcats.filter(function (c) { return deal.cats.indexOf(c) >= 0; }).length;
      if (overlap) score = Math.max(score, deal.cats[0] === qcats[0] ? 0.9 : 0.75);
    }

    var words = nq.split(' ').filter(function (w) { return w.length > 1; }).map(singular);
    if (words.length) {
      var hayWords = hay.split(' ').map(singular);
      var hits = words.filter(function (w) {
        return hay.indexOf(w) >= 0 || hayWords.some(function (h) { return nearWord(w, h); });
      }).length;
      score = Math.max(score, 0.85 * hits / words.length);
    }
    return Math.max(0, Math.min(1, score));
  }

  // ---------- value ----------
  // Benchmarks: typical price per unit in the area; beating it means value.
  var UNIT_BENCH = { wing: 1.35, nugget: 0.40, tender: 1.60, slice: 2.25, taco: 2.20, 'pizza': 14.0, donut: 1.60, cookie: 4.50, piece: 1.40 };

  function savingsAmount(deal) {
    if (deal.type === 'loyalty' && deal.freeValue) return deal.freeValue;
    if (deal.was && deal.price != null && deal.was > deal.price) return deal.was - deal.price;
    return 0;
  }
  function savingsPct(deal) {
    if (deal.type === 'loyalty' && deal.freeValue && !deal.price) return 100;
    if (deal.was && deal.price != null && deal.was > deal.price) return Math.round((deal.was - deal.price) / deal.was * 100);
    return 0;
  }
  // 0..1 value score: the best of real savings %, $ saved, portion-for-price, or calories per dollar
  function valueScore(deal) {
    var parts = [];
    var pct = savingsPct(deal);
    if (pct) parts.push(Math.min(1, pct / 50));            // 50%+ off = max
    var amt = savingsAmount(deal);
    if (amt) parts.push(Math.min(1, amt / 10) * 0.9);       // $10+ saved = 0.9
    if (deal.unit && deal.unit.n && deal.price) {
      var per = deal.price / deal.unit.n;
      var bench = UNIT_BENCH[deal.unit.kind] || UNIT_BENCH.piece;
      parts.push(Math.max(0, Math.min(1, 0.5 + (bench - per) / bench)));
    }
    if (deal.cal && deal.price) {
      parts.push(Math.min(1, (deal.cal / deal.price) / 250)); // 250+ cal per $ = max
    }
    if (deal.type === 'loyalty') parts.push(deal.loyaltyStrength || 0.6);
    if (!parts.length) return 0.3;
    return Math.max.apply(null, parts);
  }

  // ---------- proximity ----------
  function proximityScore(mi) {
    if (mi == null || isNaN(mi)) return 0.5;
    return Math.exp(-mi / 6); // 0 mi = 1, 3 mi ~ .61, 6 mi ~ .37, 15 mi ~ .08
  }

  // ---------- pickup + code verification ----------
  function pickupCodeScore(deal) {
    var pickup = deal.pickup ? 0.5 : 0;
    var code = 0;
    if (deal.code && deal.verified) code = 0.5;
    else if (deal.code) code = 0.2;
    else if (deal.type === 'loyalty' && (deal.loyaltyStrength || 0) >= 0.8) code = 0.35;
    else if (deal.type === 'value') code = 0.3; // nothing to verify, price is the price
    else code = 0.15;
    return pickup + code;
  }

  // ---------- sample locations (works anywhere) ----------
  function seeded(str) { // deterministic 0..1 from a string
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 100000) / 100000;
  }
  function offsetPoint(center, miles, bearingDeg) {
    var R = 3958.7613, br = toRad(bearingDeg), d = miles / R;
    var lat1 = toRad(center.lat), lng1 = toRad(center.lng);
    var lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(br));
    var lng2 = lng1 + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
    return { lat: lat2 * 180 / Math.PI, lng: lng2 * 180 / Math.PI };
  }
  function isLocal(user) { return haversineMiles(user, WOODBRIDGE) <= LOCAL_RADIUS_MI; }
  // Where is this deal's store for this user? Real-area sample coords near Woodbridge,
  // otherwise a deterministic sample location 0.4-6 mi from the user (same chain = same spot).
  function storeFor(deal, user) {
    if (!user || isLocal(user)) return { lat: deal.loc.lat, lng: deal.loc.lng, area: deal.loc.area, sample: false };
    var key = deal.chain + '|' + Math.round(user.lat * 20) + '|' + Math.round(user.lng * 20);
    var miles = 0.4 + seeded(key + 'd') * 5.6;
    var p = offsetPoint(user, miles, seeded(key + 'b') * 360);
    return { lat: p.lat, lng: p.lng, area: 'Sample location near you', sample: true };
  }

  // ---------- ranking ----------
  function scoreDeal(deal, opts) {
    opts = opts || {};
    var store = storeFor(deal, opts.user);
    var dist = opts.user ? haversineMiles(opts.user, store) : null;
    var r = relevance(deal, opts.query, opts.category);
    var v = valueScore(deal), p = proximityScore(dist), k = pickupCodeScore(deal);
    var boost = 0;
    if (deal.code && deal.verified) boost += BOOSTS.verifiedCode;
    if (deal.type === 'loyalty' && (deal.loyaltyStrength || 0) >= 0.8) boost += BOOSTS.strongLoyalty;
    var parts = {
      relevance: { raw: r, weight: WEIGHTS.relevance, points: r * WEIGHTS.relevance },
      value: { raw: v, weight: WEIGHTS.value, points: v * WEIGHTS.value },
      proximity: { raw: p, weight: WEIGHTS.proximity, points: p * WEIGHTS.proximity },
      pickupCode: { raw: k, weight: WEIGHTS.pickupCode, points: k * WEIGHTS.pickupCode },
      boost: { points: boost }
    };
    var total = parts.relevance.points + parts.value.points + parts.proximity.points + parts.pickupCode.points + boost;
    return { deal: deal, store: store, distance: dist, score: total, breakdown: parts };
  }

  function matchesType(deal, type) {
    if (!type || type === 'all') return true;
    return deal.type === type;
  }

  /* rankDeals(deals, { query, category, type, user, sort, pickupOnly, ids })
   * sort: 'best' | 'savings' | 'nearest' | 'cheapest' */
  function rankDeals(deals, opts) {
    opts = opts || {};
    var hasQuery = !!normalize(opts.query);
    var out = [];
    for (var i = 0; i < deals.length; i++) {
      var d = deals[i];
      if (opts.ids && opts.ids.indexOf(d.id) < 0) continue;
      if (!matchesType(d, opts.type)) continue;
      if (opts.pickupOnly && !d.pickup) continue;
      if (opts.category && d.cats.indexOf(opts.category) < 0) continue;
      var s = scoreDeal(d, opts);
      if (hasQuery && s.breakdown.relevance.raw < 0.3) continue;
      out.push(s);
    }
    var sort = opts.sort || 'best';
    out.sort(function (a, b) {
      if (sort === 'nearest') return (a.distance || 0) - (b.distance || 0) || b.score - a.score;
      if (sort === 'cheapest') return effectivePrice(a.deal) - effectivePrice(b.deal) || b.score - a.score;
      if (sort === 'savings') return savingsAmount(b.deal) - savingsAmount(a.deal) || savingsPct(b.deal) - savingsPct(a.deal) || b.score - a.score;
      return b.score - a.score || a.deal.id.localeCompare(b.deal.id);
    });
    return out;
  }
  function effectivePrice(deal) { return deal.price == null ? 0 : deal.price; }

  function daysLeft(expires, now) {
    if (!expires) return null;
    var end = new Date(expires + 'T23:59:59');
    var n = now ? new Date(now) : new Date();
    return Math.ceil((end - n) / 86400000);
  }

  return {
    WOODBRIDGE: WOODBRIDGE, LOCAL_RADIUS_MI: LOCAL_RADIUS_MI, WEIGHTS: WEIGHTS, BOOSTS: BOOSTS,
    CATEGORIES: CATEGORIES, SYNONYMS: SYNONYMS,
    haversineMiles: haversineMiles, formatMiles: formatMiles, normalize: normalize,
    queryCategories: queryCategories, relevance: relevance, valueScore: valueScore,
    savingsAmount: savingsAmount, savingsPct: savingsPct, proximityScore: proximityScore,
    pickupCodeScore: pickupCodeScore, storeFor: storeFor, isLocal: isLocal, offsetPoint: offsetPoint,
    scoreDeal: scoreDeal, rankDeals: rankDeals, daysLeft: daysLeft
  };
});
