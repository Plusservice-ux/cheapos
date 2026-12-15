/* Cheapos UI. Plain JS (ES2015), no build step, works on older iOS Safari.
 * Data: 1) live API (/api/deals)  2) real-deals snapshot + real OSM locations from the browser  3) bundled SAMPLE data. */
(function () {
  'use strict';
  var C = window.BBCore, P = window.BBPlaces, SAMPLE = window.BBData.DEALS;
  var CFG = window.APP_CONFIG || { APP_NAME: 'Cheapos', TAGLINE: 'Deals wherever you are', API_BASE: '', SNAPSHOT_PATH: 'data/deals-snapshot.json', VERIFIED_DAYS: 14 };
  var $ = function (id) { return document.getElementById(id); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var CATS = [
    ['wings', 'Wings', '🍗'], ['tacos', 'Tacos', '🌮'], ['burgers', 'Burgers', '🍔'], ['pizza', 'Pizza', '🍕'],
    ['breakfast', 'Breakfast', '🥞'], ['coffee', 'Coffee', '☕'], ['healthy', 'Healthy', '🥗'], ['chicken', 'Chicken', '🐔'],
    ['subs', 'Subs', '🥖'], ['asian', 'Asian', '🥡'], ['dessert', 'Dessert', '🍩']
  ];
  var IMG_COUNT = { asian: 3 };
  var TYPES = [['all', 'All deals', '✨'], ['code', 'Codes', '🏷️'], ['loyalty', 'Rewards', '🎁'], ['limited', 'Limited time', '⏱️'], ['value', 'Best value', '💪']];
  var DEFAULT_LOC = { lat: C.WOODBRIDGE.lat, lng: C.WOODBRIDGE.lng, label: 'Woodbridge, VA', source: 'default' };
  var RADIUS_MI = 10;

  var state = {
    query: '', category: '', type: 'all', sort: 'best', pickupOnly: false, savedOnly: false,
    user: LS.get('cheapos.loc', DEFAULT_LOC), saved: LS.get('cheapos.saved', []), loading: true,
    mode: 'loading', deals: [], local: [], meta: {}, placesOk: true
  };

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); }
  function catLabel(k) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === k) return CATS[i][1]; return k; }
  function byId(id) { for (var i = 0; i < state.deals.length; i++) if (state.deals[i].id === id) return state.deals[i]; return null; }
  function isSaved(id) { return state.saved.indexOf(id) >= 0; }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } }
  function fmtDate(iso) { if (!iso) return ''; var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
  function hashN(s, n) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % n; }
  function imgFor(d) {
    if (d.img) return (window.BB_IMG && window.BB_IMG[d.img]) || 'img/' + d.img + '.jpg';
    var cat = (d.cats && d.cats[0]) || 'burgers'; var file = cat === 'burgers' ? 'burger' : cat;
    var name = file + '-' + hashN(d.id || d.item, IMG_COUNT[cat] || 4);
    return (window.BB_IMG && window.BB_IMG[name]) || 'img/' + name + '.jpg';
  }
  function rank(extra) {
    var o = { query: state.query, category: state.category, type: state.type, sort: state.sort, pickupOnly: state.pickupOnly, user: state.user };
    for (var k in extra) o[k] = extra[k];
    return C.rankDeals(state.deals, o);
  }
  function distText(r) { if (r.distance == null) return 'nearby?'; return (r.store && r.store.sample ? '~' : '') + C.formatMiles(r.distance); }
  function unitText(d) {
    if (d.unit && d.unit.n && d.price) return '$' + (d.price / d.unit.n).toFixed(2) + '/' + d.unit.kind;
    if (d.cal && d.price) return Math.round(d.cal / d.price) + ' cal/$';
    return '';
  }
  function savingsText(d) {
    var pct = C.savingsPct(d), amt = C.savingsAmount(d);
    if (d.type === 'loyalty' && amt) return d.price ? 'Save ' + money(amt) : 'Free · ' + money(amt) + ' value';
    if (pct) return pct + '% off · save ' + money(amt);
    return '';
  }
  var TYPE_WORD = { code: 'Promo code', loyalty: 'Rewards deal', limited: 'Limited time', value: 'Everyday value' };
  function priceHTML(d) {
    var h;
    if (d.price === 0) h = '<span class="price free">FREE</span>';
    else if (d.price != null) h = '<span class="price">' + money(d.price) + '</span>';
    else h = '<span class="price word">' + TYPE_WORD[d.type] + '</span>';
    if (d.was && d.price != null && d.was > d.price) h += '<span class="was">' + money(d.was) + '</span>';
    return h;
  }
  function trustBadge(d) {
    if (d.real && d.verified) return '<span class="b verified">✓ Official</span>';
    if (d.real) return '<span class="b stale">Not re-checked</span>';
    return '<span class="b sample">Sample</span>';
  }
  function badgesHTML(d, store) {
    var h = trustBadge(d);
    if (d.type === 'loyalty') h += '<span class="b loyalty">🎁 Rewards</span>';
    if (d.type === 'limited') h += '<span class="b limited">⏱ Limited</span>';
    if (d.type === 'value') h += '<span class="b value">💪 Value</span>';
    if (d.code) h += '<span class="b codeb">Code</span>';
    if (d.pickup) h += '<span class="b pickup">Pickup</span>';
    if (d.delivery) h += '<span class="b delivery">Delivery</span>';
    return h;
  }

  // ---------- cards ----------
  function cardHTML(r, i) {
    var d = r.deal, pct = C.savingsPct(d);
    var sv = savingsText(d);
    var top = pct ? '<span class="save-pill">' + (pct === 100 ? 'FREE' : '-' + pct + '%') + '</span>' : (d.price === 0 ? '<span class="save-pill">FREE</span>' : '');
    var tl = trustBadge(d).replace('✓ Official', '✓ Official');
    return '<button class="card" data-id="' + esc(d.id) + '" style="-webkit-animation-delay:' + Math.min(i, 8) * 40 + 'ms;animation-delay:' + Math.min(i, 8) * 40 + 'ms">' +
      '<div class="ph"><img data-src="' + imgFor(d) + '" alt="">' + top +
      '<div class="tl">' + tl + '</div><span class="ph-chain">' + esc(d.chain) + '</span><span class="ph-dist">' + distText(r) + '</span></div>' +
      '<div class="cb"><div class="meta-line"><b>' + esc(d.chain) + '</b> · ' + distText(r) + '</div>' +
      '<div class="item">' + esc(d.item) + '</div>' +
      '<div class="price-row">' + priceHTML(d) + (sv ? '<span class="saved">' + sv + '</span>' : '') + '</div>' +
      (d.code ? '<div class="code-strip"><span class="lbl">USE CODE:</span><span class="cd">' + esc(d.code) + '</span><span class="copy" role="button" data-copy="' + esc(d.code) + '">Copy</span></div>' : '') +
      (d.real ? '<div class="src-line">Source: ' + esc(hostOf(d.sourceUrl)) + ' · ' + fmtDate(d.lastSeen || d.fetchedAt) + '</div>' : '') +
      '<div class="badges">' + badgesHTML(d, r.store) + '</div></div></button>';
  }
  function skeletonHTML(n, cls) {
    var h = '';
    for (var i = 0; i < n; i++) h += '<div class="sk-card"><div class="sk sk-ph"></div><div class="sk sk-l"></div><div class="sk sk-l"></div><div class="sk sk-l s"></div></div>';
    return '<section class="sec"><div class="sec-h"><div class="sk" style="width:170px;height:20px"></div></div><div class="' + (cls || 'grid') + '">' + h + '</div></section>';
  }
  function sectionHTML(title, emoji, list, mode, meta) {
    if (!list.length) return '';
    return '<section class="sec"><div class="sec-h"><h2><span class="e">' + emoji + '</span>' + title + '</h2>' + (meta ? '<span class="meta">' + meta + '</span>' : '') + '</div>' +
      '<div class="' + mode + '">' + list.map(cardHTML).join('') + '</div></section>';
  }
  function localHTML() {
    if (!state.local.length) return '';
    return '<section class="sec"><div class="sec-h"><h2><span class="e">📍</span>Local spots near you</h2><span class="meta">OpenStreetMap</span></div><div class="local-list">' +
      state.local.slice(0, 10).map(function (p) {
        return '<a class="local" target="_blank" rel="noopener" href="https://www.google.com/maps/search/' + encodeURIComponent(p.name) + '/@' + p.lat.toFixed(5) + ',' + p.lng.toFixed(5) + ',16z">' +
          '<span class="ln">' + esc(p.name) + '</span><span class="lm">' + esc(String(p.cuisine || '').replace(/_/g, ' ').replace(/;/g, ', ')) + (p.address ? ' · ' + esc(p.address) : '') + '</span><span class="ld">' + C.formatMiles(p.distance) + '</span></a>';
      }).join('') + '</div><p class="muted small-note">Independent restaurants nearby. No deals listed for these yet.</p></section>';
  }

  // ---------- render ----------
  function isBrowsing() { return !state.query && !state.category && state.type === 'all' && !state.pickupOnly && !state.savedOnly && state.sort === 'best'; }
  function renderMode() {
    var m = $('dataMode'), cls = 'proto-note';
    if (state.mode === 'live' || state.mode === 'snapshot') {
      m.innerHTML = '● Real deals · updated ' + esc(fmtDate(state.meta.generatedAt)); cls += ' live';
    } else if (state.mode === 'sample') { m.textContent = 'Offline · sample deals'; }
    else m.textContent = 'Loading deals…';
    $('protoBtn').className = cls;
  }
  function render() {
    renderChips(); renderMode();
    $('clearQ').className = 'clear' + (state.query ? ' on' : '');
    $('savedBtn').className = 'icon-btn' + (state.savedOnly ? ' on' : '');
    $('savedDot').className = 'dot' + (state.saved.length && !state.savedOnly ? ' on' : '');
    $('locLabel').textContent = state.user.label || 'Your location';
    renderBanner();
    var el = $('content');
    if (state.loading) { el.innerHTML = skeletonHTML(1, 'rail') + skeletonHTML(4); return; }
    if (isBrowsing()) {
      var all = rank({});
      var codes = rank({ type: 'code' }).slice(0, 8);
      var free = rank({ type: 'loyalty' }).slice(0, 8);
      var real = state.mode !== 'sample';
      var html = sectionHTML('Recommended near you', '🔥', all.slice(0, 8), 'rail', 'Best match') +
        sectionHTML(real ? 'Codes on official pages' : 'Codes that work', '🏷️', codes, 'rail', real ? 'Printed by the chain' : 'Sample') +
        sectionHTML(real ? 'All deals near you' : 'Popular deals', '⭐', real ? all.slice(0, 30) : all.slice().sort(function (a, b) { return (b.deal.popular || 0) - (a.deal.popular || 0); }).slice(0, 12), 'grid', all.length + ' deals') +
        sectionHTML('Free with rewards', '🎁', free, 'rail', 'Loyalty') + localHTML();
      el.innerHTML = html || emptyHTML(false);
    } else {
      var res = rank(state.savedOnly ? { ids: state.saved } : {});
      var label = [];
      if (state.savedOnly) label.push('Saved');
      if (state.query) label.push('“' + esc(state.query) + '”');
      if (state.category) label.push(catLabel(state.category));
      if (state.type !== 'all') label.push(TYPES.filter(function (t) { return t[0] === state.type; })[0][1]);
      var sortName = $('sort').options[$('sort').selectedIndex].text;
      el.innerHTML = !res.length ? emptyHTML(state.savedOnly) :
        '<section class="sec results"><div class="sec-h"><h2>' + res.length + ' deal' + (res.length > 1 ? 's' : '') + (label.length ? ' · ' + label.join(' · ') : '') + '</h2><span class="meta">' + sortName + '</span></div>' +
        '<div class="grid">' + res.map(cardHTML).join('') + '</div></section>';
    }
    loadImages(el);
  }
  function emptyHTML(saved) {
    return '<div class="empty"><div class="big">' + (saved ? '💚' : '🔍') + '</div><h3>' + (saved ? 'No saved deals yet' : 'No deals found') + '</h3>' +
      '<p>' + (saved ? 'Tap the heart on any deal to save it here.' : 'Try “wings”, “pizza”, “coffee” or a restaurant name. Only chains with a location near you are shown.') + '</p><button class="btn-ghost" id="resetBtn">Show all deals</button></div>';
  }
  function renderChips() {
    $('cats').innerHTML = CATS.map(function (c) {
      return '<button class="chip' + (state.category === c[0] ? ' on' : '') + '" data-cat="' + c[0] + '"><span class="e">' + c[2] + '</span>' + c[1] + '</button>';
    }).join('');
    $('types').innerHTML = TYPES.map(function (t) {
      return '<button class="chip' + (state.type === t[0] ? ' on' : '') + '" data-type="' + t[0] + '">' + t[2] + ' ' + t[1] + '</button>';
    }).join('');
  }
  function renderBanner() {
    var b = $('farBanner'), msg = '';
    if (state.mode === 'sample') {
      msg = '⚠️ <b>Showing sample deals.</b> Live deals couldn\'t load (offline?). Prices and codes below are examples, not real offers.';
      if (!C.isLocal(state.user)) msg += ' Locations are samples near ' + esc(state.user.label) + '.';
    } else if ((state.mode === 'live' || state.mode === 'snapshot') && !state.placesOk) {
      msg = '📍 Couldn\'t reach OpenStreetMap for nearby locations, so distances are unknown and every chain is shown.';
    } else if (state.mode === 'snapshot' || state.mode === 'live') {
      msg = '✅ <b>' + state.deals.length + ' real deals</b> from chains with a location within ' + RADIUS_MI + ' mi of ' + esc(state.user.label) + '. Each links to its source.';
    }
    b.innerHTML = msg; b.className = msg ? 'far-banner' + (state.mode === 'sample' ? ' warn' : '') : 'far-banner hidden';
  }
  function loadImages(root) {
    var imgs = root.querySelectorAll('img[data-src]');
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        img.onload = function () { img.className = 'ld'; };
        img.src = img.getAttribute('data-src'); img.removeAttribute('data-src');
        if (img.complete) img.className = 'ld';
      })(imgs[i]);
    }
  }

  // ---------- data loading ----------
  var loadSeq = 0;
  function apiURL() {
    var base = CFG.API_BASE || '';
    if (base && base.charAt(base.length - 1) !== '/') base += '/';
    return base + 'api/deals?lat=' + state.user.lat.toFixed(5) + '&lon=' + state.user.lng.toFixed(5) + '&radius=' + RADIUS_MI;
  }
  function useSample() {
    state.mode = 'sample'; state.deals = SAMPLE; state.local = []; state.meta = {}; state.placesOk = true;
  }
  function loadData() {
    var seq = ++loadSeq;
    state.loading = true; render();
    var done = function () { if (seq !== loadSeq) return; state.loading = false; render(); if (location.hash.indexOf('#deal/') === 0) onHash(); };
    P.getJSON(apiURL(), 9000).then(function (j) {
      if (!j || !j.deals || !j.meta) throw new Error('no api');
      if (seq !== loadSeq) return;
      state.mode = 'live'; state.deals = j.deals; state.local = j.local || []; state.meta = j.meta; state.placesOk = j.meta.places !== 'unavailable';
      done();
    }).catch(function () {
      return P.getJSON(CFG.SNAPSHOT_PATH + '?v=' + Math.floor(Date.now() / 36e5), 9000).then(function (snap) {
        if (!snap || !snap.deals || !snap.deals.length) throw new Error('no snapshot');
        var days = snap.verifiedDays || CFG.VERIFIED_DAYS;
        var today = new Date(); today.setHours(0, 0, 0, 0);
        var deals = snap.deals.filter(function (d) { return !d.expires || new Date(d.expires + 'T23:59:59') >= today; })
          .map(function (d) { var c = {}; for (var k in d) c[k] = d[k]; c.verified = C.isOfficial(d, days); c.real = true; return c; });
        state.meta = { generatedAt: snap.generatedAt };
        var keys = []; deals.forEach(function (d) { if (d.chainKey && keys.indexOf(d.chainKey) < 0) keys.push(d.chainKey); });
        return P.overpass(state.user.lat, state.user.lng, RADIUS_MI, snap.chains).catch(function () {
          return P.placesFallback(state.user.lat, state.user.lng, RADIUS_MI, snap.chains, keys, CFG.PLACES_PATH || 'data/places-snapshot.json');
        }).then(function (res) {
          if (seq !== loadSeq) return;
          state.placesOk = true; state.mode = 'snapshot';
          state.deals = C.attachStores(deals, C.nearestByChain(res.places), true);
          state.local = C.localSpots(res.places, 12);
          done();
        }, function () {
          if (seq !== loadSeq) return;
          state.placesOk = false; state.mode = 'snapshot'; state.local = [];
          state.deals = C.attachStores(deals, {}, false);
          done();
        });
      });
    }).catch(function () { if (seq !== loadSeq) return; useSample(); done(); });
  }

  // ---------- copy + toast ----------
  var toastT;
  function toast(html) {
    var t = $('toast'); t.innerHTML = html; t.className = 'toast on';
    clearTimeout(toastT); toastT = setTimeout(function () { t.className = 'toast'; }, 2400);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.fontSize = '16px';
    document.body.appendChild(ta);
    var range = document.createRange(); range.selectNodeContents(ta);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    ta.setSelectionRange(0, text.length);
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }
  function copyCode(code) {
    var done = function () { toast('<span class="ck">✓</span>Copied <b>' + esc(code) + '</b> · paste it at checkout'); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(code).then(done, function () { fallbackCopy(code); done(); });
    else { fallbackCopy(code); done(); }
  }

  // ---------- sheets ----------
  function openSheet(html) {
    var s = $('sheet'); s.innerHTML = html; s.scrollTop = 0;
    $('sheetWrap').className = 'sheet-wrap open'; $('sheetWrap').setAttribute('aria-hidden', 'false');
    document.body.className = 'lock';
  }
  function closeSheet() {
    $('sheetWrap').className = 'sheet-wrap'; $('sheetWrap').setAttribute('aria-hidden', 'true');
    document.body.className = '';
    if (location.hash.indexOf('#deal/') === 0) { if (history.replaceState) history.replaceState(null, '', location.pathname + location.search); else location.hash = ''; }
  }
  function whyHTML(r) {
    var b = r.breakdown, d = r.deal;
    var relNote = state.query ? 'Matches “' + esc(state.query) + '”' : state.category ? 'In ' + catLabel(state.category) : 'Browsing all (neutral)';
    var vparts = [];
    if (C.savingsPct(d)) vparts.push(C.savingsPct(d) + '% off');
    if (unitText(d)) vparts.push(unitText(d));
    if (d.type === 'loyalty') vparts.push('rewards offer');
    var kparts = [(d.pickup ? 'Pickup ✓' : 'No pickup'), d.code ? (d.verified ? 'Code on official page ✓' : 'Code (not re-checked lately)') : (d.verified ? 'Official source ✓' : d.real ? 'Official page, not re-checked lately' : 'Sample')];
    var rows = [
      ['Search relevance', '40%', b.relevance, relNote],
      ['Value', '30%', b.value, vparts.join(' · ') || (d.price != null ? money(d.price) : 'Value read from the deal text')],
      ['Proximity', '20%', b.proximity, r.distance == null ? 'Distance unknown' : distText(r) + ' away'],
      ['Pickup + source', '10%', b.pickupCode, kparts.join(' · ')]
    ];
    var h = '<div class="why">';
    rows.forEach(function (x) {
      h += '<div class="why-row"><div class="why-top"><span class="n">' + x[0] + '</span><span class="w">' + x[1] + '</span><span class="p">+' + (x[2].points * 100).toFixed(1) + '</span></div>' +
        '<div class="bar"><i style="width:' + Math.round(x[2].raw * 100) + '%"></i></div><div class="why-note">' + x[3] + '</div></div>';
    });
    if (b.boost.points > 0) h += '<div class="why-row"><div class="why-top"><span class="n">Boost</span><span class="w">' + (d.code ? 'official code' : 'strong rewards') + '</span><span class="p">+' + (b.boost.points * 100).toFixed(1) + '</span></div></div>';
    h += '<div class="why-total"><span>Cheapo Score</span><span>' + (r.score * 100).toFixed(1) + '</span></div></div>';
    return h;
  }
  function mapsURL(d, store) {
    if (!store || store.lat == null) return 'https://www.google.com/maps/search/' + encodeURIComponent(d.chain + ' near ' + state.user.label);
    return 'https://www.google.com/maps/search/' + encodeURIComponent(d.chain) + '/@' + store.lat.toFixed(5) + ',' + store.lng.toFixed(5) + ',16z';
  }
  function openDeal(id) {
    var d = byId(id); if (!d) return;
    var r = C.scoreDeal(d, { query: state.query, category: state.category, user: state.user });
    var dl = C.daysLeft(d.expires);
    var exp = d.expires ? (dl < 0 ? 'Expired' : fmtDate(d.expires + 'T12:00:00') + ' · <span class="' + (dl <= 7 ? 'exp-soon' : '') + '">' + (dl === 0 ? 'ends today' : dl + ' day' + (dl === 1 ? '' : 's') + ' left') + '</span>') : (d.real ? 'No end date on the source page' : 'Ongoing');
    var sv = savingsText(d), ut = unitText(d);
    var primary = d.pickup
      ? '<a class="btn btn-primary" href="' + d.links.order + '" target="_blank" rel="noopener"><b class="bi">🛍️</b><span>Order pickup in app<small>Opens ' + esc(d.chain) + ' ordering · ' + esc(d.app) + '</small></span></a>'
      : '<a class="btn btn-primary" href="' + (d.links.doordash || d.links.ubereats) + '" target="_blank" rel="noopener">Order on ' + (d.links.doordash ? 'DoorDash' : 'Uber Eats') + '</a>';
    var sec = (d.links.doordash || d.links.ubereats) ? '<div class="btn-row">' +
      (d.links.doordash ? '<a class="btn btn-dd" href="' + d.links.doordash + '" target="_blank" rel="noopener">DoorDash</a>' : '') +
      (d.links.ubereats ? '<a class="btn btn-ue" href="' + d.links.ubereats + '" target="_blank" rel="noopener">Uber Eats</a>' : '') + '</div>' : '';
    var tip = d.code || d.type === 'loyalty' ? 'Codes and rewards usually only work in ' + esc(d.chain) + (/s$/i.test(d.chain) ? '\'' : '\'s') + ' own app/site, not delivery apps.' : 'Pickup in the restaurant app skips delivery and service fees.';
    var srcFacts = d.real
      ? '<div class="fact"><span class="k">Source</span><span class="v"><a href="' + esc(d.sourceUrl) + '" target="_blank" rel="noopener">' + esc(hostOf(d.sourceUrl)) + '</a> · ' + (d.verified ? '<b class="ok">Official</b>' : 'Official page (not re-checked in ' + (CFG.VERIFIED_DAYS) + ' days)') + '</span></div>' +
        '<div class="fact"><span class="k">Updated</span><span class="v">' + fmtDate(d.lastSeen || d.fetchedAt) + (d.firstSeen && d.firstSeen !== d.lastSeen ? ' · first seen ' + fmtDate(d.firstSeen) : '') + '</span></div>' +
        (d.evidence ? '<div class="fact"><span class="k">On the page</span><span class="v quote">“' + esc(d.evidence) + '”</span></div>' : '')
      : '<div class="fact"><span class="k">Source</span><span class="v">Sample data (offline fallback). Not a real offer.</span></div>';
    var where = r.store && r.store.lat != null
      ? esc(r.store.area || '') + (r.store.real ? ' <a class="muted" href="' + esc(r.store.osm || '#') + '" target="_blank" rel="noopener">(OpenStreetMap)</a>' : r.store.sample ? ' <span class="muted">(sample location)</span>' : ' <span class="muted">(approx.)</span>')
      : 'Nearest location unknown';
    var html = '<button class="sheet-close" id="sheetX" aria-label="Close">✕</button>' +
      '<div class="d-hero"><img src="' + imgFor(d) + '" alt=""><div class="tl">' + trustBadge(d) + '</div></div>' +
      '<div class="sp" style="padding-top:4px">' +
      '<div class="d-chain">' + esc(d.chain) + ' · ' + distText(r) + '</div>' +
      '<div class="d-item">' + esc(d.item) + '</div>' + (d.desc ? '<p class="d-desc">' + esc(d.desc) + '</p>' : '') +
      '<div class="d-price">' + priceHTML(d) + (sv ? '<span class="saved">' + sv + '</span>' : '') + (ut ? '<span class="unit">' + ut + '</span>' : '') + '</div>' +
      '<div class="badges">' + badgesHTML(d, r.store) + '</div>' +
      (d.real ? '<div class="src-pill">Source: <a href="' + esc(d.sourceUrl) + '" target="_blank" rel="noopener">' + esc(hostOf(d.sourceUrl)) + '</a> · Updated ' + fmtDate(d.lastSeen || d.fetchedAt) + '</div>' : '') +
      (d.code ? '<div class="code-box"><div class="lbl">USE CODE:</div><div class="cd">' + esc(d.code) + '</div><button class="copy" data-copy="' + esc(d.code) + '">Copy code</button><div class="vf">' + (d.real ? 'Printed on ' + esc(hostOf(d.sourceUrl)) + ' · seen ' + fmtDate(d.lastSeen || d.fetchedAt) : 'Sample code, not real') + '</div></div>' : '') +
      '<div class="cta">' + primary + sec + '<div class="btn-line"><a class="btn btn-sec" href="' + mapsURL(d, r.store) + '" target="_blank" rel="noopener">📍 Directions</a><button class="btn btn-sec btn-save' + (isSaved(d.id) ? ' on' : '') + '" id="saveBtn" data-id="' + esc(d.id) + '">' + (isSaved(d.id) ? '♥ Saved' : '♡ Save') + '</button></div>' +
      '<p class="outnote">' + tip + ' ' + esc(CFG.APP_NAME) + ' never takes orders or payment.</p></div>' +
      '<div class="facts">' + srcFacts +
      '<div class="fact"><span class="k">Where</span><span class="v">' + where + '</span></div>' +
      '<div class="fact"><span class="k">Ends</span><span class="v">' + exp + '</span></div>' +
      (d.terms ? '<div class="fact"><span class="k">Terms</span><span class="v">' + esc(d.terms) + '</span></div>' : '') +
      '<div class="fact"><span class="k">Category</span><span class="v">' + d.cats.map(catLabel).join(', ') + '</span></div></div>' +
      '<h3>Why it ranked here</h3>' + whyHTML(r) +
      '<p class="outnote" style="margin-top:12px">' + (d.real ? 'Deal text extracted by AI from the public source page and checked against it. Prices can vary by location; confirm in the app.' : 'Sample data.') + '</p></div>';
    openSheet(html);
  }
  function openLocation() {
    var quick = ['Woodbridge, VA', 'Dale City, VA', 'Lake Ridge, VA', 'Dumfries, VA', 'Manassas, VA', 'Stafford, VA', 'Washington, DC', 'New York, NY', 'Chicago, IL', 'Los Angeles, CA'];
    openSheet('<div class="grab"></div><button class="sheet-close" id="sheetX" aria-label="Close" style="background:var(--card)">✕</button><div class="sp">' +
      '<h2>Your location</h2><p class="muted" style="margin:0">' + esc(CFG.TAGLINE) + '. We find real restaurants within ' + RADIUS_MI + ' mi.</p>' +
      '<div class="loc-cur"><div class="ic">📍</div><div><b>' + esc(state.user.label) + '</b><small>' + (state.mode === 'sample' ? 'Sample deals (offline)' : state.deals.length + ' real deals nearby') + '</small></div></div>' +
      '<button class="btn btn-primary" id="geoBtn" style="height:50px">◎ Use my location</button>' +
      '<form class="loc-form" id="locForm"><input id="locInput" type="text" inputmode="search" placeholder="City or ZIP (e.g. 22191, Austin TX)" aria-label="City or ZIP"><button type="submit">Go</button></form>' +
      '<div class="loc-status" id="locStatus"></div>' +
      '<h3>Quick picks</h3><div class="quick">' + quick.map(function (q) { return '<button class="chip" data-place="' + q + '">' + q + '</button>'; }).join('') + '</div></div>');
  }
  function openAbout() {
    var gen = state.meta.generatedAt ? fmtDate(state.meta.generatedAt) : '—';
    openSheet('<div class="grab"></div><button class="sheet-close" id="sheetX" aria-label="Close" style="background:var(--card)">✕</button><div class="sp about">' +
      '<div style="text-align:center;margin:6px 0 14px"><img src="icons/icon-192.png" width="84" height="84" style="border-radius:20px;box-shadow:0 0 40px rgba(34,224,122,.3)" alt=""><h2 style="margin-top:10px">' + esc(CFG.APP_NAME) + '</h2><div style="color:var(--green);font-weight:700">' + esc(CFG.TAGLINE) + '</div></div>' +
      '<p><b>Where the deals come from.</b> A refresh job reads each chain\'s public deals, offers and rewards pages (nothing from third-party deal sites), and AI pulls out the deals. Every deal links to its source page and shows when it was last seen. Deals data updated: <b>' + gen + '</b>.</p>' +
      '<ul><li><b>Official</b> = seen on the chain\'s own page within the last ' + CFG.VERIFIED_DAYS + ' days. Older deals stay listed as <b>Not re-checked</b> until the chain's page is read again.</li>' +
      '<li>Codes are shown only when printed on the source page. Expired deals are removed.</li>' +
      '<li>Restaurant locations are real, from OpenStreetMap. Only chains with a location near you are shown.</li>' +
      '<li>Prices vary by location. Always confirm in the restaurant\'s app before you order.</li>' +
      '<li>Order buttons open the restaurant\'s own site/app, DoorDash or Uber Eats. ' + esc(CFG.APP_NAME) + ' never takes orders or payment and is not affiliated with any of them.</li>' +
      '<li>If live data can\'t load, the app falls back to clearly labeled <b>sample</b> deals.</li>' +
      '<li>Ranking: relevance 40%, value 30%, proximity 20%, pickup + official source 10%.</li></ul>' +
      '<p class="muted">Install: on iPhone tap Share → Add to Home Screen. On Android tap ⋮ → Install app. Map data © OpenStreetMap contributors. Food photos: Unsplash.</p></div>');
  }

  function setLocation(loc, msg) {
    state.user = loc; LS.set('cheapos.loc', loc);
    closeSheet();
    loadData();
    toast('<span class="ck">📍</span>' + (msg || 'Finding deals near ' + esc(loc.label)));
  }
  function setStatus(t, err) { var s = $('locStatus'); if (s) { s.innerHTML = t; s.className = 'loc-status' + (err ? ' err' : ''); } }
  function useGeo() {
    if (!navigator.geolocation) { setStatus('Location isn\'t available on this device. Type a city or ZIP instead.', true); return; }
    setStatus('<span class="spin"></span>Finding you…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude, lng = pos.coords.longitude;
      setStatus('<span class="spin"></span>Got it, looking up your city…');
      P.reverse(lat, lng).then(function (label) { setLocation({ lat: lat, lng: lng, label: label, source: 'gps' }); });
    }, function (err) {
      setStatus((err && err.code === 1 ? 'Location permission was denied.' : 'Couldn\'t get your location.') + ' Type a city or ZIP instead.', true);
    }, { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 });
  }
  function searchPlace(q) {
    q = (q || '').trim(); if (!q) return;
    setStatus('<span class="spin"></span>Looking up “' + esc(q) + '”…');
    P.geocode(q).then(function (r) { setLocation({ lat: r.lat, lng: r.lng, label: r.label, source: r.source }); })
      .catch(function () { setStatus('Couldn\'t find “' + esc(q) + '” (or you\'re offline). Try a ZIP or “City, ST”.', true); });
  }

  // ---------- events ----------
  if (!Element.prototype.closest) {
    Element.prototype.closest = function (s) { var el = this; while (el && el.nodeType === 1) { if ((el.matches || el.webkitMatchesSelector).call(el, s)) return el; el = el.parentNode; } return null; };
  }
  var qT;
  $('q').addEventListener('input', function (e) { clearTimeout(qT); var v = e.target.value; qT = setTimeout(function () { state.query = v.trim(); render(); }, 110); });
  $('searchForm').addEventListener('submit', function (e) { e.preventDefault(); state.query = $('q').value.trim(); $('q').blur(); render(); });
  $('clearQ').addEventListener('click', function () { $('q').value = ''; state.query = ''; render(); $('q').focus(); });
  $('cats').addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (!b) return; var c = b.getAttribute('data-cat'); state.category = state.category === c ? '' : c; render(); });
  $('types').addEventListener('click', function (e) { var b = e.target.closest('[data-type]'); if (!b) return; state.type = b.getAttribute('data-type'); render(); });
  $('sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
  $('pickupOnly').addEventListener('change', function (e) { state.pickupOnly = e.target.checked; render(); });
  $('locBtn').addEventListener('click', openLocation);
  $('protoBtn').addEventListener('click', openAbout);
  $('aboutLink').addEventListener('click', function (e) { e.preventDefault(); openAbout(); });
  $('brandHome').addEventListener('click', function (e) { e.preventDefault(); resetAll(); window.scrollTo(0, 0); });
  $('savedBtn').addEventListener('click', function () { state.savedOnly = !state.savedOnly; render(); window.scrollTo(0, $('cats').offsetTop - 70); });
  $('sheetBackdrop').addEventListener('click', closeSheet);
  function resetAll() { state.query = ''; state.category = ''; state.type = 'all'; state.sort = 'best'; state.pickupOnly = false; state.savedOnly = false; $('q').value = ''; $('sort').value = 'best'; $('pickupOnly').checked = false; render(); }
  document.addEventListener('click', function (e) {
    var t = e.target;
    var cp = t.closest('[data-copy]');
    if (cp) { e.preventDefault(); e.stopPropagation(); copyCode(cp.getAttribute('data-copy')); return; }
    var card = t.closest('.card[data-id]');
    if (card) { location.hash = 'deal/' + encodeURIComponent(card.getAttribute('data-id')); return; }
    if (t.id === 'sheetX') { closeSheet(); return; }
    if (t.id === 'resetBtn') { resetAll(); return; }
    if (t.id === 'geoBtn') { useGeo(); return; }
    var pl = t.closest('[data-place]');
    if (pl) { searchPlace(pl.getAttribute('data-place')); return; }
    if (t.id === 'saveBtn') {
      var id = t.getAttribute('data-id'), i = state.saved.indexOf(id);
      if (i >= 0) state.saved.splice(i, 1); else state.saved.push(id);
      LS.set('cheapos.saved', state.saved);
      t.className = 'btn btn-sec btn-save' + (i < 0 ? ' on' : ''); t.textContent = i < 0 ? '♥ Saved' : '♡ Save';
      toast(i < 0 ? '<span class="ck">♥</span>Saved to your deals' : 'Removed from saved');
      render();
    }
  });
  document.addEventListener('submit', function (e) { if (e.target.id === 'locForm') { e.preventDefault(); searchPlace($('locInput').value); } });
  document.addEventListener('keydown', function (e) { if (e.keyCode === 27) closeSheet(); });
  function onHash() {
    var h = location.hash;
    if (h.indexOf('#deal/') === 0) openDeal(decodeURIComponent(h.slice(6)));
    else if ($('sheetWrap').className.indexOf('open') >= 0 && $('sheet').querySelector('.d-hero')) closeSheet();
  }
  window.addEventListener('hashchange', onHash);

  // ---------- boot ----------
  render();
  loadData();
  setTimeout(function () { $('splash').className = 'splash gone'; }, 650);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  window.APP = { state: state, render: render, openDeal: openDeal, setLocation: setLocation, copyCode: copyCode, loadData: loadData };
})();
