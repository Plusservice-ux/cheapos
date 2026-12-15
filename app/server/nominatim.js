/* Fallback for restaurant locations when every Overpass server is down: OpenStreetMap Nominatim search,
 * one request per chain, >= 1.1 s apart (Nominatim usage policy), cached 24h. Returns Overpass-shaped JSON
 * so the same parser handles both. */
const { CHAINS } = require('./sources');
const { cacheGet, cacheSet, UA } = require('./fetcher');
const BASE = process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org/search';
const TTL = 24 * 3600e3;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let last = 0;

function viewbox(lat, lng, radiusMi) {
  const dLat = radiusMi / 69, dLng = radiusMi / (69 * Math.cos(lat * Math.PI / 180));
  return [lng - dLng, lat + dLat, lng + dLng, lat - dLat].map(n => n.toFixed(4)).join(',');
}
/* Nominatim jsonv2 results -> Overpass-like elements */
function toElements(results) {
  return (results || []).filter(r => r && r.lat && r.lon && (r.name || (r.namedetails && r.namedetails.name))).map(r => {
    const a = r.address || {}, x = r.extratags || {}, n = r.namedetails || {};
    const tags = { name: r.name || n.name, amenity: r.category === 'amenity' ? r.type : (x.amenity || 'restaurant') };
    if (n.brand || x.brand) tags.brand = n.brand || x.brand;
    if (x['brand:wikidata']) tags['brand:wikidata'] = x['brand:wikidata'];
    if (x.cuisine) tags.cuisine = x.cuisine;
    if (x.website) tags.website = x.website;
    if (a.house_number) tags['addr:housenumber'] = a.house_number;
    if (a.road) tags['addr:street'] = a.road;
    const city = a.city || a.town || a.village || a.hamlet || a.suburb;
    if (city) tags['addr:city'] = city;
    if (a.state) tags['addr:state'] = a.state === 'Virginia' ? 'VA' : a.state;
    return { type: r.osm_type, id: r.osm_id, lat: +r.lat, lon: +r.lon, tags };
  });
}
async function searchChain(name, lat, lng, radiusMi, timeoutMs) {
  const wait = last + 1100 - Date.now(); if (wait > 0) await sleep(wait); last = Date.now();
  const url = BASE + '?format=jsonv2&bounded=1&limit=15&addressdetails=1&extratags=1&namedetails=1&q=' + encodeURIComponent(name) + '&viewbox=' + viewbox(lat, lng, radiusMi);
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(timeoutMs || 12000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const inflight = {};
/* chainKeys: which chains to look up (default: all known). */
function nominatimPlaces(lat, lng, radiusMi, chainKeys, opts) {
  opts = opts || {};
  const keys = (chainKeys && chainKeys.length ? chainKeys : Object.keys(CHAINS)).filter(k => CHAINS[k]).sort();
  const key = [lat.toFixed(2), lng.toFixed(2), radiusMi, keys.join('.')].join(',');
  const hit = !opts.noCache && cacheGet('nominatim', key, TTL);
  if (hit) return Promise.resolve(hit);
  if (inflight[key]) return inflight[key];
  inflight[key] = (async () => {
    const elements = [], errors = [];
    for (const k of keys) {
      try { elements.push(...toElements(await searchChain(CHAINS[k].name, lat, lng, radiusMi, opts.timeoutMs))); }
      catch (e) { errors.push(k + ' ' + e.message); }
    }
    const j = { elements, source: 'nominatim', errors };
    if (elements.length) cacheSet('nominatim', key, j);
    return j;
  })().finally(() => { delete inflight[key]; });
  return inflight[key];
}
module.exports = { nominatimPlaces, toElements, viewbox };
