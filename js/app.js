/* Cheapos UI. Plain JS (ES2015), no build step, works on older iOS Safari. */
(function () {
  'use strict';
  var C = window.BBCore, DATA = window.BBData, P = window.BBPlaces;
  var DEALS = DATA.DEALS;
  function imgSrc(n) { return (window.BB_IMG && window.BB_IMG[n]) || 'img/' + n + '.jpg'; }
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
  var TYPES = [['all', 'All deals', '✨'], ['code', 'Codes', '🏷️'], ['loyalty', 'Freebies', '🎁'], ['limited', 'Limited time', '⏱️'], ['value', 'Best value', '💪']];
  var DEFAULT_LOC = { lat: C.WOODBRIDGE.lat, lng: C.WOODBRIDGE.lng, label: 'Woodbridge, VA', source: 'default' };

  var state = {
    query: '', category: '', type: 'all', sort: 'best', pickupOnly: false, savedOnly: false,
    user: LS.get('bb.loc', DEFAULT_LOC), saved: LS.get('bb.saved', []), loading: true
  };

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); }
  function catLabel(k) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === k) return CATS[i][1]; return k; }
  function byId(id) { for (var i = 0; i < DEALS.length; i++) if (DEALS[i].id === id) return DEALS[i]; return null; }
  function isSaved(id) { return state.saved.indexOf(id) >= 0; }
  function rank(extra) {
    var o = { query: state.query, category: state.category, type: state.type, sort: state.sort, pickupOnly: state.pickupOnly, user: state.user };
    for (var k in extra) o[k] = extra[k];
    return C.rankDeals(DEALS, o);
  }
  function distText(r) { return (r.store.sample ? '~' : '') + C.formatMiles(r.distance); }
  function unitText(d) {
    if (d.unit && d.unit.n && d.price) {
      var per = d.price / d.unit.n;
      return '$' + per.toFixed(per < 1 ? 2 : 2) + '/' + d.unit.kind;
    }
    if (d.cal && d.price) return Math.round(d.cal / d.price) + ' cal/$';
    return '';
  }
  function savingsText(d) {
    var pct = C.savingsPct(d), amt = C.savingsAmount(d);
    if (d.type === 'loyalty' && amt) return d.price ? 'Save ' + money(amt) : 'Free · ' + money(amt) + ' value';
    if (pct) return pct + '% off · save ' + money(amt);
    return '';
  }
  function badgesHTML(d, store, compact) {
    var h = '';
    if (d.code && d.verified) h += '<span class="b verified">✓ Verified code</span>';
    if (d.type === 'loyalty') h += '<span class="b loyalty">🎁 Loyalty</span>';
    if (d.type === 'limited') h += '<span class="b limited">⏱ Limited time</span>';
    if (d.type === 'value') h += '<span class="b value">💪 Value</span>';
    if (d.pickup) h += '<span class="b pickup">Pickup</span>';
    if (d.delivery) h += '<span class="b delivery">Delivery</span>';
    if (!compact && store && store.sample) h += '<span class="b sample">Sample location</span>';
    return h;
  }

  // ---------- cards ----------
  function cardHTML(r, i) {
    var d = r.deal, pct = C.savingsPct(d);
    var priceH = d.price ? '<span class="price">' + money(d.price) + '</span>' : '<span class="price free">FREE</span>';
    if (d.was && d.was > d.price) priceH += '<span class="was">' + money(d.was) + '</span>';
    var sv = savingsText(d);
    var top = '';
    if (pct) top = '<span class="save-pill">' + (pct === 100 ? 'FREE' : '-' + pct + '%') + '</span>';
    var tl = '';
    if (d.code && d.verified) tl = '<span class="b verified">✓ Verified</span>';
    else if (d.type === 'limited') tl = '<span class="b limited">⏱ Limited</span>';
    else if (d.type === 'loyalty') tl = '<span class="b loyalty">🎁 Loyalty</span>';
    return '<button class="card" data-id="' + d.id + '" style="-webkit-animation-delay:' + Math.min(i, 8) * 40 + 'ms;animation-delay:' + Math.min(i, 8) * 40 + 'ms">' +
      '<div class="ph"><img data-src="' + imgSrc(d.img) + '" alt="' + esc(d.item) + '">' + top +
      '<div class="tl">' + tl + '</div><span class="ph-chain">' + esc(d.chain) + '</span><span class="ph-dist">' + distText(r) + '</span></div>' +
      '<div class="cb"><div class="meta-line"><b>' + esc(d.chain) + '</b> · ' + distText(r) + '</div>' +
      '<div class="item">' + esc(d.item) + '</div>' +
      '<div class="price-row">' + priceH + (sv ? '<span class="saved">' + sv + '</span>' : '') + '</div>' +
      (d.code ? '<div class="code-strip"><span class="lbl">USE CODE:</span><span class="cd">' + esc(d.code) + '</span><span class="copy" role="button" data-copy="' + esc(d.code) + '">Copy</span></div>' : '') +
      '<div class="badges">' + badgesHTML(d, r.store, true) + '</div></div></button>';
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

  // ---------- render ----------
  function isBrowsing() { return !state.query && !state.category && state.type === 'all' && !state.pickupOnly && !state.savedOnly && state.sort === 'best'; }
  function render() {
    renderChips();
    $('clearQ').className = 'clear' + (state.query ? ' on' : '');
    $('savedBtn').className = 'icon-btn' + (state.savedOnly ? ' on' : '');
    $('savedDot').className = 'dot' + (state.saved.length && !state.savedOnly ? ' on' : '');
    $('locLabel').textContent = state.user.label || 'Your location';
    renderFar();
    var el = $('content');
    if (state.loading) { el.innerHTML = skeletonHTML(1, 'rail') + skeletonHTML(4); return; }
    if (isBrowsing()) {
      var rec = rank({}).slice(0, 8);
      var codes = rank({ type: 'code' }).filter(function (r) { return r.deal.verified; }).slice(0, 8);
      var free = rank({ type: 'loyalty' }).slice(0, 8);
      var pop = rank({}).sort(function (a, b) { return b.deal.popular - a.deal.popular; }).slice(0, 12);
      el.innerHTML = sectionHTML('Recommended near you', '🔥', rec, 'rail', 'Best match') +
        sectionHTML('Codes that work', '🏷️', codes, 'rail', 'Sample-verified') +
        sectionHTML('Popular deals', '⭐', pop, 'grid', '') +
        sectionHTML('Free with signup', '🎁', free, 'rail', 'Loyalty');
    } else {
      var res = rank(state.savedOnly ? { ids: state.saved } : {});
      var label = [];
      if (state.savedOnly) label.push('Saved');
      if (state.query) label.push('“' + esc(state.query) + '”');
      if (state.category) label.push(catLabel(state.category));
      if (state.type !== 'all') label.push(TYPES.filter(function (t) { return t[0] === state.type; })[0][1]);
      var sortName = $('sort').options[$('sort').selectedIndex].text;
      if (!res.length) {
        el.innerHTML = '<div class="empty"><div class="big">' + (state.savedOnly ? '💚' : '🔍') + '</div><h3>' + (state.savedOnly ? 'No saved deals yet' : 'No deals found') + '</h3>' +
          '<p>' + (state.savedOnly ? 'Tap the heart on any deal to save it here.' : 'Try “wings”, “pizza”, “coffee” or a restaurant name.') + '</p><button class="btn-ghost" id="resetBtn">Show all deals</button></div>';
      } else {
        el.innerHTML = '<section class="sec results"><div class="sec-h"><h2>' + res.length + ' deal' + (res.length > 1 ? 's' : '') + (label.length ? ' · ' + label.join(' · ') : '') + '</h2><span class="meta">' + sortName + '</span></div>' +
          '<div class="grid">' + res.map(cardHTML).join('') + '</div></section>';
      }
    }
    loadImages(el);
  }
  function renderChips() {
    $('cats').innerHTML = CATS.map(function (c) {
      return '<button class="chip' + (state.category === c[0] ? ' on' : '') + '" data-cat="' + c[0] + '"><span class="e">' + c[2] + '</span>' + c[1] + '</button>';
    }).join('');
    $('types').innerHTML = TYPES.map(function (t) {
      return '<button class="chip' + (state.type === t[0] ? ' on' : '') + '" data-type="' + t[0] + '">' + t[2] + ' ' + t[1] + '</button>';
    }).join('');
  }
  function renderFar() {
    var b = $('farBanner');
    if (C.isLocal(state.user)) { b.className = 'far-banner hidden'; return; }
    var mi = Math.round(C.haversineMiles(state.user, C.WOODBRIDGE));
    b.innerHTML = '🌎 <b>Deals near ' + esc(state.user.label) + '.</b> You\'re ' + mi.toLocaleString() + ' mi from our Woodbridge sample area, so these are national-chain deals at <b>sample nearby locations</b>. Distances are estimates.';
    b.className = 'far-banner';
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
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(code).then(done, function () { fallbackCopy(code); done(); });
    } else { fallbackCopy(code); done(); }
  }

  // ---------- sheets ----------
  function openSheet(html, onOpen) {
    var s = $('sheet'); s.innerHTML = html; s.scrollTop = 0;
    $('sheetWrap').className = 'sheet-wrap open'; $('sheetWrap').setAttribute('aria-hidden', 'false');
    document.body.className = 'lock';
    if (onOpen) onOpen(s);
  }
  function closeSheet() {
    $('sheetWrap').className = 'sheet-wrap'; $('sheetWrap').setAttribute('aria-hidden', 'true');
    document.body.className = '';
    if (location.hash.indexOf('#deal/') === 0) history.replaceState ? history.replaceState(null, '', location.pathname + location.search) : (location.hash = '');
  }

  function whyHTML(r) {
    var b = r.breakdown, d = r.deal;
    var relNote = state.query ? 'Matches “' + esc(state.query) + '”' : state.category ? 'In ' + catLabel(state.category) : 'Browsing all (neutral)';
    var vparts = [];
    if (C.savingsPct(d)) vparts.push(C.savingsPct(d) + '% off');
    if (unitText(d)) vparts.push(unitText(d));
    if (d.type === 'loyalty') vparts.push('freebie worth ' + money(C.savingsAmount(d)));
    var kparts = [(d.pickup ? 'Pickup ✓' : 'No pickup'), d.code ? (d.verified ? 'Verified code ✓' : 'Unverified code') : (d.type === 'loyalty' ? 'Loyalty offer' : 'No code needed')];
    var rows = [
      ['Search relevance', '40%', b.relevance, relNote],
      ['Value', '30%', b.value, vparts.join(' · ') || 'Everyday price'],
      ['Proximity', '20%', b.proximity, distText(r) + ' away'],
      ['Pickup + code', '10%', b.pickupCode, kparts.join(' · ')]
    ];
    var h = '<div class="why">';
    rows.forEach(function (x) {
      h += '<div class="why-row"><div class="why-top"><span class="n">' + x[0] + '</span><span class="w">' + x[1] + '</span><span class="p">+' + (x[2].points * 100).toFixed(1) + '</span></div>' +
        '<div class="bar"><i style="width:' + Math.round(x[2].raw * 100) + '%"></i></div><div class="why-note">' + x[3] + '</div></div>';
    });
    if (b.boost.points > 0) h += '<div class="why-row"><div class="why-top"><span class="n">Boost</span><span class="w">' + (d.code ? 'verified code' : 'strong loyalty') + '</span><span class="p">+' + (b.boost.points * 100).toFixed(1) + '</span></div></div>';
    h += '<div class="why-total"><span>Cheapo Score</span><span>' + (r.score * 100).toFixed(1) + '</span></div></div>';
    return h;
  }
  function mapsURL(d, store) {
    return 'https://www.google.com/maps/search/' + encodeURIComponent(d.chain) + '/@' + store.lat.toFixed(5) + ',' + store.lng.toFixed(5) + ',14z';
  }
  function openDeal(id) {
    var d = byId(id); if (!d) return;
    var r = C.scoreDeal(d, { query: state.query, category: state.category, user: state.user });
    var dl = C.daysLeft(d.expires);
    var exp = d.expires ? (dl < 0 ? 'Expired' : new Date(d.expires + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' · <span class="' + (dl <= 7 ? 'exp-soon' : '') + '">' + (dl === 0 ? 'ends today' : dl + ' day' + (dl === 1 ? '' : 's') + ' left') + '</span>') : 'Ongoing';
    var priceH = d.price ? '<span class="price">' + money(d.price) + '</span>' : '<span class="price free">FREE</span>';
    if (d.was && d.was > d.price) priceH += '<span class="was">' + money(d.was) + '</span>';
    var sv = savingsText(d), ut = unitText(d);
    var primary = d.pickup
      ? '<a class="btn btn-primary" href="' + d.links.order + '" target="_blank" rel="noopener" data-out="order"><span>Order pickup in app<small>Opens ' + esc(d.chain) + ' ordering · ' + esc(d.app) + '</small></span></a>'
      : '<a class="btn btn-primary" href="' + (d.links.doordash || d.links.ubereats) + '" target="_blank" rel="noopener">Order on ' + (d.links.doordash ? 'DoorDash' : 'Uber Eats') + '</a>';
    var sec = '';
    if (d.links.doordash || d.links.ubereats) {
      sec = '<div class="btn-row">' +
        (d.links.doordash ? '<a class="btn btn-dd" href="' + d.links.doordash + '" target="_blank" rel="noopener">DoorDash</a>' : '') +
        (d.links.ubereats ? '<a class="btn btn-ue" href="' + d.links.ubereats + '" target="_blank" rel="noopener">Uber Eats</a>' : '') + '</div>';
    }
    var tip = d.pickup ? (d.code || d.type === 'loyalty' ? 'Best deal: this ' + (d.code ? 'code' : 'reward') + ' works in ' + esc(d.chain) + '\'s own app/site. Delivery apps usually won\'t honor it.' : 'Pickup in the restaurant app skips delivery and service fees.') : 'Delivery only for this deal.';
    var html = '<button class="sheet-close" id="sheetX" aria-label="Close">✕</button>' +
      '<div class="d-hero"><img src="' + imgSrc(d.img) + '" alt="' + esc(d.item) + '"><div class="tl">' + (C.savingsPct(d) ? '<span class="b verified" style="font-size:13px">' + (C.savingsPct(d) === 100 ? 'FREE' : '-' + C.savingsPct(d) + '%') + '</span>' : '') + '</div></div>' +
      '<div class="sp" style="padding-top:4px">' +
      '<div class="d-chain">' + esc(d.chain) + ' · ' + distText(r) + '</div>' +
      '<div class="d-item">' + esc(d.item) + '</div>' + (d.desc ? '<p class="d-desc">' + esc(d.desc) + '</p>' : '') +
      '<div class="d-price">' + priceH + (sv ? '<span class="saved">' + sv + '</span>' : '') + (ut ? '<span class="unit">' + ut + '</span>' : '') + '</div>' +
      '<div class="badges">' + badgesHTML(d, r.store, false) + '</div>' +
      (d.code ? '<div class="code-box"><div class="lbl">USE CODE:</div><div class="cd">' + esc(d.code) + '</div><button class="copy" data-copy="' + esc(d.code) + '">Copy code</button><div class="vf">' + (d.verified ? '✓ Verified (sample flag)' : 'Not yet verified') + ' · sample code for this prototype</div></div>' : '') +
      '<div class="cta">' + primary + sec + '<div class="btn-line"><a class="btn btn-sec" href="' + mapsURL(d, r.store) + '" target="_blank" rel="noopener">📍 Directions</a><button class="btn btn-sec btn-save' + (isSaved(d.id) ? ' on' : '') + '" id="saveBtn" data-id="' + d.id + '">' + (isSaved(d.id) ? '♥ Saved' : '♡ Save') + '</button></div>' +
      '<p class="outnote">' + tip + ' Cheapos never takes orders or payment.</p></div>' +
      '<div class="facts">' +
      '<div class="fact"><span class="k">Where</span><span class="v">' + esc(r.store.area) + (r.store.sample ? ' <span class="muted">(estimate for ' + esc(state.user.label) + ')</span>' : ' <span class="muted">(approx.)</span>') + '</span></div>' +
      '<div class="fact"><span class="k">Ends</span><span class="v">' + exp + '</span></div>' +
      '<div class="fact"><span class="k">Terms</span><span class="v">' + esc(d.terms || '—') + '</span></div>' +
      '<div class="fact"><span class="k">Category</span><span class="v">' + d.cats.map(catLabel).join(', ') + '</span></div></div>' +
      '<h3>Why it ranked here</h3>' + whyHTML(r) +
      '<p class="outnote" style="margin-top:12px">Prototype · prices, deals and codes are sample data.</p></div>';
    openSheet(html);
  }

  function openLocation() {
    var quick = ['Woodbridge, VA', 'Dale City, VA', 'Lake Ridge, VA', 'Dumfries, VA', 'Manassas, VA', 'Stafford, VA', 'Washington, DC', 'New York, NY', 'Chicago, IL', 'Los Angeles, CA'];
    var html = '<div class="grab"></div><button class="sheet-close" id="sheetX" aria-label="Close" style="background:var(--card)">✕</button><div class="sp">' +
      '<h2>Your location</h2><p class="muted" style="margin:0">Deals wherever you are. We rank by distance from here.</p>' +
      '<div class="loc-cur"><div class="ic">📍</div><div><b>' + esc(state.user.label) + '</b><small>' + (C.isLocal(state.user) ? 'Full Woodbridge-area deal set' : 'National chains · sample nearby locations') + '</small></div></div>' +
      '<button class="btn btn-primary" id="geoBtn" style="height:50px">◎ Use my location</button>' +
      '<form class="loc-form" id="locForm"><input id="locInput" type="text" inputmode="search" placeholder="City or ZIP (e.g. 22191, Austin TX)" aria-label="City or ZIP"><button type="submit">Go</button></form>' +
      '<div class="loc-status" id="locStatus"></div>' +
      '<h3>Quick picks</h3><div class="quick">' + quick.map(function (q) { return '<button class="chip" data-place="' + q + '">' + q + '</button>'; }).join('') + '</div></div>';
    openSheet(html);
  }
  function openAbout() {
    openSheet('<div class="grab"></div><button class="sheet-close" id="sheetX" aria-label="Close" style="background:var(--card)">✕</button><div class="sp about">' +
      '<div style="text-align:center;margin:6px 0 14px"><img src="icons/icon-192.png" width="84" height="84" style="border-radius:20px;box-shadow:0 0 40px rgba(34,224,122,.3)" alt=""><h2 style="margin-top:10px">Cheapos</h2><div style="color:var(--green);font-weight:700">Deals wherever you are</div></div>' +
      '<p><b>This is a prototype with sample deals.</b> Prices, discounts, coupon codes and "verified" flags are illustrative sample data, not real offers. Codes may not work at checkout.</p>' +
      '<ul><li>Restaurants are real chains with locations around Woodbridge, Dale City, Lake Ridge, Dumfries and Potomac Mills, VA. Store spots are approximate.</li>' +
      '<li>Outside the Woodbridge area, national-chain deals are shown at <b>sample nearby locations</b>, so distances are estimates.</li>' +
      '<li>Order buttons open the restaurant\'s own site/app, DoorDash or Uber Eats. Cheapos never takes orders or payment.</li>' +
      '<li>Ranking: relevance 40%, value 30%, proximity 20%, pickup + verified code 10%, with a boost for verified codes and strong loyalty offers. Open any deal to see its score.</li>' +
      '<li>Not affiliated with any restaurant, DoorDash or Uber Eats. Food photos from Unsplash.</li></ul>' +
      '<p class="muted">Install: on iPhone tap Share → Add to Home Screen. On Android tap ⋮ → Install app.</p></div>');
  }

  function setLocation(loc, msg) {
    state.user = loc; LS.set('bb.loc', loc);
    closeSheet();
    state.loading = true; render();
    setTimeout(function () { state.loading = false; render(); toast('<span class="ck">📍</span>' + (msg || 'Showing deals near ' + esc(loc.label))); }, 380);
  }
  function setStatus(t, err) { var s = $('locStatus'); if (s) { s.innerHTML = t; s.className = 'loc-status' + (err ? ' err' : ''); } }
  function useGeo() {
    if (!navigator.geolocation) { setStatus('Location isn\'t available on this device. Showing Woodbridge.', true); return; }
    setStatus('<span class="spin"></span>Finding you…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude, lng = pos.coords.longitude;
      setStatus('<span class="spin"></span>Got it, looking up your city…');
      P.reverse(lat, lng).then(function (label) { setLocation({ lat: lat, lng: lng, label: label, source: 'gps' }); });
    }, function (err) {
      var why = err && err.code === 1 ? 'Location permission was denied.' : 'Couldn\'t get your location.';
      setStatus(why + ' Using Woodbridge, VA. You can also type a city or ZIP.', true);
      if (state.user.source !== 'default') return;
    }, { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 });
  }
  function searchPlace(q) {
    q = (q || '').trim(); if (!q) return;
    setStatus('<span class="spin"></span>Looking up “' + esc(q) + '”…');
    P.geocode(q).then(function (r) { setLocation({ lat: r.lat, lng: r.lng, label: r.label, source: r.source }); })
      .catch(function () { setStatus('Couldn\'t find “' + esc(q) + '” (or you\'re offline). Try a ZIP or “City, ST”.', true); });
  }

  // ---------- events ----------
  var qT;
  $('q').addEventListener('input', function (e) {
    clearTimeout(qT); var v = e.target.value;
    qT = setTimeout(function () { state.query = v.trim(); render(); }, 110);
  });
  $('searchForm').addEventListener('submit', function (e) { e.preventDefault(); state.query = $('q').value.trim(); $('q').blur(); render(); });
  $('clearQ').addEventListener('click', function () { $('q').value = ''; state.query = ''; render(); $('q').focus(); });
  $('cats').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-cat]') : null; if (!b) return;
    var c = b.getAttribute('data-cat'); state.category = state.category === c ? '' : c; render();
  });
  $('types').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-type]') : null; if (!b) return;
    state.type = b.getAttribute('data-type'); render();
  });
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
    var cp = t.closest ? t.closest('[data-copy]') : null;
    if (cp) { e.preventDefault(); e.stopPropagation(); copyCode(cp.getAttribute('data-copy')); return; }
    var card = t.closest ? t.closest('.card[data-id]') : null;
    if (card) { location.hash = 'deal/' + card.getAttribute('data-id'); return; }
    if (t.id === 'sheetX') { closeSheet(); return; }
    if (t.id === 'resetBtn') { resetAll(); return; }
    if (t.id === 'geoBtn') { useGeo(); return; }
    var pl = t.closest ? t.closest('[data-place]') : null;
    if (pl) { searchPlace(pl.getAttribute('data-place')); return; }
    if (t.id === 'saveBtn') {
      var id = t.getAttribute('data-id'), i = state.saved.indexOf(id);
      if (i >= 0) state.saved.splice(i, 1); else state.saved.push(id);
      LS.set('bb.saved', state.saved);
      t.className = 'btn btn-sec btn-save' + (i < 0 ? ' on' : ''); t.textContent = i < 0 ? '♥ Saved' : '♡ Save';
      toast(i < 0 ? '<span class="ck">♥</span>Saved to your deals' : 'Removed from saved');
      render();
    }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id === 'locForm') { e.preventDefault(); searchPlace($('locInput').value); }
  });
  document.addEventListener('keydown', function (e) { if (e.keyCode === 27) closeSheet(); });
  function onHash() {
    var h = location.hash;
    if (h.indexOf('#deal/') === 0) openDeal(decodeURIComponent(h.slice(6)));
    else if ($('sheetWrap').className.indexOf('open') >= 0 && $('sheet').querySelector('.d-hero')) closeSheet();
  }
  window.addEventListener('hashchange', onHash);

  // Element.closest polyfill (iOS < 9 / old WebViews)
  if (!Element.prototype.closest) {
    Element.prototype.closest = function (s) { var el = this; while (el && el.nodeType === 1) { if ((el.matches || el.webkitMatchesSelector).call(el, s)) return el; el = el.parentNode; } return null; };
  }

  // ---------- boot ----------
  render();
  setTimeout(function () {
    state.loading = false; render();
    $('splash').className = 'splash gone';
    if (location.hash.indexOf('#deal/') === 0) onHash();
  }, 650);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  window.BB = { state: state, render: render, openDeal: openDeal, setLocation: setLocation, copyCode: copyCode };
})();
