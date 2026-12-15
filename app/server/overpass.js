/* Real restaurant locations from OpenStreetMap via the Overpass API (free, no key). Cached 24h. */
const { chainFromTags } = require('./sources');
const { cacheGet, cacheSet, UA } = require('./fetcher');
const ENDPOINTS = (process.env.OVERPASS_URLS || 'https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter,https://overpass.kumi.systems/api/interpreter').split(',');
const TTL = 24 * 3600e3;
let downAt = 0;

function haversineMiles(a, b) {
  const R = 3958.7613, toR = d => d * Math.PI / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}
function buildQuery(lat, lng, radiusMeters) {
  const r = Math.round(radiusMeters), a = '(around:' + r + ',' + lat.toFixed(5) + ',' + lng.toFixed(5) + ')';
  return '[out:json][timeout:25];(nwr["amenity"~"^(fast_food|restaurant|cafe|ice_cream)$"]["name"]' + a + ';);out center tags 600;';
}
function addressOf(t) {
  const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
  const city = t['addr:city'] || t['addr:place'] || '';
  return [street, city && (city + (t['addr:state'] ? ', ' + t['addr:state'] : ''))].filter(Boolean).join(', ');
}
/* Turn Overpass JSON into places sorted by distance from user */
function parseOverpass(json, user) {
  const els = (json && json.elements) || [];
  const seen = {};
  const out = [];
  els.forEach(e => {
    const lat = e.lat != null ? e.lat : e.center && e.center.lat;
    const lng = e.lon != null ? e.lon : e.center && e.center.lon;
    const t = e.tags || {};
    if (lat == null || lng == null || !t.name) return;
    const key = e.type + '/' + e.id; if (seen[key]) return; seen[key] = 1;
    const chainKey = chainFromTags(t);
    const p = {
      id: key, name: t.name, chainKey: chainKey || null, brand: t.brand || null,
      lat, lng, address: addressOf(t), amenity: t.amenity, cuisine: t.cuisine || null,
      website: t.website || t['contact:website'] || null, osm: 'https://www.openstreetmap.org/' + key
    };
    if (user) p.distance = Math.round(haversineMiles(user, { lat, lng }) * 100) / 100;
    out.push(p);
  });
  out.sort((a, b) => (a.distance || 0) - (b.distance || 0));
  return out;
}
/* Nearest location per chain, plus notable local (non-chain) restaurants */
function summarize(places, maxLocal) {
  const nearestByChain = {};
  places.forEach(p => { if (p.chainKey && (!nearestByChain[p.chainKey] || p.distance < nearestByChain[p.chainKey].distance)) nearestByChain[p.chainKey] = p; });
  const local = places.filter(p => !p.brand && !p.chainKey && p.amenity === 'restaurant' && p.cuisine).slice(0, maxLocal || 12);
  return { nearestByChain, local };
}
async function fetchPlaces(lat, lng, radiusMi, opts) {
  opts = opts || {};
  radiusMi = Math.min(Math.max(+radiusMi || 8, 1), 25);
  const key = [lat.toFixed(2), lng.toFixed(2), radiusMi].join(',');
  const user = { lat, lng };
  const hit = !opts.noCache && cacheGet('overpass', key, TTL);
  if (hit) return { places: parseOverpass(hit, user), source: 'cache', radiusMi };
  const q = buildQuery(lat, lng, radiusMi * 1609.34);
  const errors = [];
  if (Date.now() - downAt < +(process.env.OVERPASS_DOWN_MS || 600000)) errors.push('overpass marked down');
  else for (const ep of ENDPOINTS) {
    try {
      const r = await fetch(ep, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(opts.timeoutMs || 20000) });
      if (!r.ok) { errors.push(ep + ' HTTP ' + r.status); continue; }
      const j = await r.json();
      if (!j || !Array.isArray(j.elements) || (!j.elements.length && j.remark)) { errors.push(ep + ' bad response'); continue; }
      cacheSet('overpass', key, j);
      return { places: parseOverpass(j, user), source: 'overpass', endpoint: ep, radiusMi };
    } catch (e) { errors.push(ep + ' ' + e.message); }
  }
  if (!errors[0] || errors[0] !== 'overpass marked down') downAt = Date.now();
  // Fallback: OpenStreetMap Nominatim, per chain (real OSM locations, no local spots)
  if (opts.fallback !== false) {
    try {
      const job = require('./nominatim').nominatimPlaces(lat, lng, radiusMi, opts.chains);
      const j = await Promise.race([job, new Promise(r => setTimeout(() => r(null), opts.fallbackWaitMs == null ? 25000 : opts.fallbackWaitMs))]);
      if (j && j.elements && j.elements.length) return { places: parseOverpass(j, user), source: 'nominatim', errors, radiusMi };
    } catch (e) { errors.push('nominatim ' + e.message); }
  }
  return { places: [], source: 'unavailable', errors, radiusMi };
}
module.exports = { buildQuery, parseOverpass, summarize, fetchPlaces, haversineMiles };
