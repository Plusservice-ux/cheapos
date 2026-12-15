/* Location helpers: Nominatim geocoding (free, no key) with an offline fallback table. */
(function (root) {
  var PLACES = [
    ['Woodbridge, VA', 38.65, -77.26, ['22191', '22192', '22193', 'woodbridge']],
    ['Dale City, VA', 38.637, -77.311, ['dale city', 'dalecity']],
    ['Lake Ridge, VA', 38.688, -77.298, ['lake ridge', 'lakeridge']],
    ['Dumfries, VA', 38.567, -77.328, ['22025', '22026', 'dumfries', 'triangle']],
    ['Potomac Mills, VA', 38.643, -77.296, ['potomac mills']],
    ['Manassas, VA', 38.751, -77.475, ['20109', '20110', '20111', '20112', 'manassas']],
    ['Stafford, VA', 38.422, -77.408, ['22554', '22556', 'stafford']],
    ['Fredericksburg, VA', 38.303, -77.461, ['22401', '22405', '22407', '22408', 'fredericksburg']],
    ['Lorton, VA', 38.704, -77.228, ['22079', 'lorton']],
    ['Springfield, VA', 38.789, -77.187, ['22150', '22151', '22152', '22153', 'springfield']],
    ['Alexandria, VA', 38.805, -77.047, ['22301', '22314', 'alexandria']],
    ['Fairfax, VA', 38.846, -77.306, ['22030', '22031', '22032', 'fairfax']],
    ['Quantico, VA', 38.522, -77.293, ['22134', 'quantico']],
    ['Gainesville, VA', 38.796, -77.614, ['20155', 'gainesville']],
    ['Washington, DC', 38.895, -77.036, ['20001', '20002', 'dc', 'washington dc', 'washington']],
    ['Baltimore, MD', 39.290, -76.612, ['21201', 'baltimore']],
    ['Richmond, VA', 37.541, -77.436, ['23219', 'richmond']],
    ['Philadelphia, PA', 39.953, -75.165, ['19103', 'philadelphia', 'philly']],
    ['New York, NY', 40.713, -74.006, ['10001', '10007', 'new york', 'nyc', 'manhattan']],
    ['Atlanta, GA', 33.749, -84.388, ['30303', 'atlanta']],
    ['Charlotte, NC', 35.227, -80.843, ['28202', 'charlotte']],
    ['Miami, FL', 25.762, -80.192, ['33101', '33130', 'miami']],
    ['Orlando, FL', 28.538, -81.379, ['32801', 'orlando']],
    ['Chicago, IL', 41.878, -87.630, ['60601', '60602', 'chicago']],
    ['Houston, TX', 29.760, -95.370, ['77002', 'houston']],
    ['Dallas, TX', 32.777, -96.797, ['75201', 'dallas']],
    ['Austin, TX', 30.267, -97.743, ['78701', 'austin']],
    ['Denver, CO', 39.739, -104.990, ['80202', 'denver']],
    ['Phoenix, AZ', 33.448, -112.074, ['85004', 'phoenix']],
    ['Las Vegas, NV', 36.170, -115.140, ['89101', 'las vegas', 'vegas']],
    ['Los Angeles, CA', 34.052, -118.244, ['90012', '90001', 'los angeles', 'la']],
    ['San Francisco, CA', 37.775, -122.419, ['94103', 'san francisco', 'sf']],
    ['Seattle, WA', 47.606, -122.332, ['98101', 'seattle']],
    ['Boston, MA', 42.360, -71.059, ['02108', 'boston']],
    ['Nashville, TN', 36.163, -86.781, ['37203', 'nashville']]
  ];
  function norm(s) { return String(s || '').toLowerCase().replace(/,?\s*(va|virginia|usa|us)\b/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function offline(q) {
    var n = norm(q); if (!n) return null;
    for (var i = 0; i < PLACES.length; i++) {
      var p = PLACES[i];
      if (norm(p[0]) === n || p[3].indexOf(n) >= 0) return { label: p[0], lat: p[1], lng: p[2], source: 'offline' };
    }
    for (var j = 0; j < PLACES.length; j++) {
      if (norm(PLACES[j][0]).indexOf(n) === 0 && n.length >= 3) return { label: PLACES[j][0], lat: PLACES[j][1], lng: PLACES[j][2], source: 'offline' };
    }
    return null;
  }
  function nearestKnown(lat, lng) {
    var best = null, bd = 1e9;
    PLACES.forEach(function (p) {
      var d = Math.pow(p[1] - lat, 2) + Math.pow((p[2] - lng) * Math.cos(lat * Math.PI / 180), 2);
      if (d < bd) { bd = d; best = p; }
    });
    return best && bd < 0.02 ? best[0] : null; // within ~10 mi
  }
  function getJSON(url, ms) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest(), done = false;
      var t = setTimeout(function () { if (!done) { done = true; x.abort(); reject(new Error('timeout')); } }, ms || 6000);
      x.open('GET', url); x.setRequestHeader('Accept', 'application/json');
      x.onload = function () { if (done) return; done = true; clearTimeout(t); try { resolve(JSON.parse(x.responseText)); } catch (e) { reject(e); } };
      x.onerror = function () { if (done) return; done = true; clearTimeout(t); reject(new Error('network')); };
      x.send();
    });
  }
  function shortLabel(a, fallback) {
    if (!a) return fallback;
    var city = a.city || a.town || a.village || a.hamlet || a.suburb || a.county;
    var st = a['ISO3166-2-lvl4'] ? a['ISO3166-2-lvl4'].split('-')[1] : (a.state || '');
    return city ? city + (st ? ', ' + st : '') : fallback;
  }
  // Forward geocode a city or ZIP. Tries offline table first for speed, then Nominatim.
  function geocode(q) {
    var off = offline(q);
    if (off) return Promise.resolve(off);
    var url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&countrycodes=us&q=' + encodeURIComponent(q);
    return getJSON(url, 7000).then(function (arr) {
      if (!arr || !arr.length) throw new Error('notfound');
      var r = arr[0];
      return { label: shortLabel(r.address, r.display_name.split(',').slice(0, 2).join(',')), lat: parseFloat(r.lat), lng: parseFloat(r.lon), source: 'nominatim' };
    });
  }
  // Reverse geocode coordinates into "City, ST"
  function reverse(lat, lng) {
    var known = nearestKnown(lat, lng);
    var url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&addressdetails=1&lat=' + lat + '&lon=' + lng;
    return getJSON(url, 6000).then(function (r) { return shortLabel(r.address, known || 'Your location'); })
      .catch(function () { return known || 'Your location'; });
  }
  // ---- Real nearby restaurants from OpenStreetMap (Overpass API, free, CORS-enabled). Cached 24h in localStorage. ----
  var OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  function postForm(url, body, ms) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest(), done = false;
      var t = setTimeout(function () { if (!done) { done = true; x.abort(); reject(new Error('timeout')); } }, ms || 20000);
      x.open('POST', url); x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
      x.onload = function () { if (done) return; done = true; clearTimeout(t); if (x.status !== 200) return reject(new Error('HTTP ' + x.status)); try { resolve(JSON.parse(x.responseText)); } catch (e) { reject(e); } };
      x.onerror = function () { if (done) return; done = true; clearTimeout(t); reject(new Error('network')); };
      x.send(body);
    });
  }
  function overpass(lat, lng, radiusMi, chains) {
    var key = 'cheapos.osm.' + lat.toFixed(2) + ',' + lng.toFixed(2) + ',' + radiusMi;
    try {
      var c = JSON.parse(localStorage.getItem(key) || 'null');
      if (c && Date.now() - c.t < 864e5) return Promise.resolve({ places: c.p, source: 'cache' });
    } catch (e) {}
    var r = Math.round(radiusMi * 1609.34);
    var q = '[out:json][timeout:25];(nwr["amenity"~"^(fast_food|restaurant|cafe|ice_cream)$"]["name"](around:' + r + ',' + lat.toFixed(5) + ',' + lng.toFixed(5) + '););out center tags 600;';
    var i = 0;
    function attempt() {
      if (i >= OVERPASS.length) return Promise.reject(new Error('Overpass unavailable'));
      var ep = OVERPASS[i++];
      return postForm(ep, 'data=' + encodeURIComponent(q), 20000).then(function (json) {
        if (!json || !json.elements || (!json.elements.length && json.remark)) throw new Error('bad response');
        var places = window.BBCore.parsePlaces(json, { lat: lat, lng: lng }, chains || {});
        var slim = places.slice(0, 400).map(function (p) { return { id: p.id, name: p.name, brand: p.brand, chainKey: p.chainKey, lat: p.lat, lng: p.lng, address: p.address, amenity: p.amenity, cuisine: p.cuisine, osm: p.osm, distance: p.distance }; });
        try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), p: slim })); } catch (e) {}
        return { places: slim, source: 'overpass' };
      }, attempt);
    }
    return attempt();
  }

  // ---- Fallbacks when Overpass is down: (1) bundled places snapshot near the default area, (2) Nominatim per chain ----
  function nomElements(results) {
    var out = [];
    (results || []).forEach(function (r) {
      var a = r.address || {}, x = r.extratags || {}, n = r.namedetails || {};
      var name = r.name || n.name; if (!r.lat || !r.lon || !name) return;
      var t = { name: name, amenity: r.category === 'amenity' ? r.type : (x.amenity || 'restaurant') };
      if (n.brand || x.brand) t.brand = n.brand || x.brand;
      if (x['brand:wikidata']) t['brand:wikidata'] = x['brand:wikidata'];
      if (x.cuisine) t.cuisine = x.cuisine;
      if (a.house_number) t['addr:housenumber'] = a.house_number;
      if (a.road) t['addr:street'] = a.road;
      var city = a.city || a.town || a.village || a.hamlet || a.suburb; if (city) t['addr:city'] = city;
      if (a.state) t['addr:state'] = a.state === 'Virginia' ? 'VA' : a.state;
      out.push({ type: r.osm_type, id: r.osm_id, lat: +r.lat, lon: +r.lon, tags: t });
    });
    return out;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function placesFallback(lat, lng, radiusMi, chains, keys, snapPath) {
    var C = window.BBCore, user = { lat: lat, lng: lng };
    return getJSON(snapPath || 'data/places-snapshot.json', 8000).then(function (s) {
      if (!s || !s.places || !s.center || C.haversineMiles(user, s.center) > Math.max(0, s.radiusMi - radiusMi / 2)) throw new Error('far');
      var places = s.places.map(function (p) { var c = {}; for (var k in p) c[k] = p[k]; c.distance = Math.round(C.haversineMiles(user, p) * 100) / 100; return c; })
        .filter(function (p) { return p.distance <= radiusMi; }).sort(function (a, b) { return a.distance - b.distance; });
      return { places: places, source: 'snapshot', generatedAt: s.generatedAt };
    }).catch(function () {
      var key = 'cheapos.nom.' + lat.toFixed(2) + ',' + lng.toFixed(2) + ',' + radiusMi;
      try { var c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < 864e5) return { places: C.parsePlaces({ elements: c.e }, user, chains), source: 'nominatim-cache' }; } catch (e) {}
      var dLat = radiusMi / 69, dLng = radiusMi / (69 * Math.cos(lat * Math.PI / 180));
      var vb = [lng - dLng, lat + dLat, lng + dLng, lat - dLat].map(function (n) { return n.toFixed(4); }).join(',');
      var els = [], list = (keys || []).filter(function (k) { return chains[k]; }).slice(0, 20);
      var p = Promise.resolve();
      list.forEach(function (k, i) {
        p = p.then(function () { return i ? wait(1100) : null; }).then(function () {
          return getJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&bounded=1&limit=15&addressdetails=1&extratags=1&namedetails=1&q=' + encodeURIComponent(chains[k].name) + '&viewbox=' + vb, 9000)
            .then(function (r) { els = els.concat(nomElements(r)); }, function () {});
        });
      });
      return p.then(function () {
        if (!els.length) throw new Error('no places');
        try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), e: els })); } catch (e) {}
        return { places: C.parsePlaces({ elements: els }, user, chains), source: 'nominatim' };
      });
    });
  }
  root.BBPlaces = { PLACES: PLACES, offline: offline, geocode: geocode, reverse: reverse, nearestKnown: nearestKnown, overpass: overpass, placesFallback: placesFallback, nomElements: nomElements, getJSON: getJSON };
})(typeof self !== 'undefined' ? self : this);
