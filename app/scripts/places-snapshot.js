#!/usr/bin/env node
/* Writes site/data/places-snapshot.json: real OSM restaurant locations around the default area (Woodbridge, VA),
 * so the static site (GitHub Pages) can show distances even when the public Overpass servers are down.
 * Uses Overpass, falling back to Nominatim. Usage: node scripts/places-snapshot.js [lat lon radiusMi] */
const fs = require('fs'), path = require('path');
const { fetchPlaces, summarize } = require('../server/overpass');
async function build(lat, lng, radiusMi) {
  const deals = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'data'), 'deals.json'), 'utf8')).deals || [];
  const chains = Object.keys(deals.reduce((m, d) => (d.chainKey && (m[d.chainKey] = 1), m), {}));
  const r = await fetchPlaces(lat, lng, radiusMi, { chains, fallbackWaitMs: 240000 });
  if (r.source === 'unavailable' || !r.places.length) { console.log('places snapshot skipped:', (r.errors || []).join('; ')); return null; }
  const s = summarize(r.places, 20);
  const keep = r.places.filter(p => p.chainKey || s.local.indexOf(p) >= 0).slice(0, 500)
    .map(p => ({ id: p.id, name: p.name, brand: p.brand, chainKey: p.chainKey, lat: p.lat, lng: p.lng, address: p.address, amenity: p.amenity, cuisine: p.cuisine, osm: p.osm }));
  const out = { generatedAt: new Date().toISOString(), source: r.source, center: { lat, lng }, radiusMi, count: keep.length, places: keep };
  const file = path.join(__dirname, '..', 'site', 'data', 'places-snapshot.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out));
  console.log('places snapshot:', keep.length, 'places from', r.source, '(' + Object.keys(s.nearestByChain).length + ' chains)');
  return out;
}
module.exports = { build };
if (require.main === module) {
  const a = process.argv.slice(2).map(Number);
  build(a[0] || 38.65, a[1] || -77.26, a[2] || 10).then(() => process.exit(0), e => { console.error(e); process.exit(1); });
}
