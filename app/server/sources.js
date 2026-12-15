/* Supported chains: how to recognise them in OpenStreetMap and where their PUBLIC deals pages live.
 * kind: 'official' = the chain's own site. 'reported' = reputable public deal roundup that cites chains. */
const CHAINS = {
  wingstop:    { name: 'Wingstop', qid: 'Q8025339', names: ['wingstop'], cats: ['wings', 'chicken'], order: 'https://www.wingstop.com/order', dd: 'wingstop', ue: 'wingstop', app: 'Wingstop app' },
  bww:         { name: 'Buffalo Wild Wings', qid: 'Q509255', names: ['buffalo wild wings', 'bww', 'buffalo wild wings go'], cats: ['wings'], order: 'https://www.buffalowildwings.com/order', dd: 'buffalo-wild-wings', ue: 'buffalo-wild-wings', app: 'BWW app' },
  tacobell:    { name: 'Taco Bell', qid: 'Q752941', names: ['taco bell'], cats: ['tacos'], order: 'https://www.tacobell.com/food', dd: 'taco-bell', ue: 'taco-bell', app: 'Taco Bell app' },
  chipotle:    { name: 'Chipotle', qid: 'Q465751', names: ['chipotle', 'chipotle mexican grill'], cats: ['tacos', 'healthy'], order: 'https://www.chipotle.com/order', dd: 'chipotle', ue: 'chipotle', app: 'Chipotle app' },
  mcd:         { name: "McDonald's", qid: 'Q38076', names: ["mcdonald's", 'mcdonalds'], cats: ['burgers', 'breakfast'], order: 'https://www.mcdonalds.com/us/en-us/mobile-order-and-pay.html', dd: 'mcdonalds', ue: 'mcdonalds', app: "McDonald's app" },
  wendys:      { name: "Wendy's", qid: 'Q550258', names: ["wendy's", 'wendys'], cats: ['burgers'], order: 'https://order.wendys.com/', dd: 'wendys', ue: 'wendys', app: "Wendy's app" },
  bk:          { name: 'Burger King', qid: 'Q177054', names: ['burger king'], cats: ['burgers'], order: 'https://www.bk.com/', dd: 'burger-king', ue: 'burger-king', app: 'BK app' },
  fiveguys:    { name: 'Five Guys', qid: 'Q1131810', names: ['five guys', 'five guys burgers and fries'], cats: ['burgers'], order: 'https://order.fiveguys.com/', dd: 'five-guys', ue: 'five-guys', app: 'Five Guys app' },
  dominos:     { name: "Domino's", qid: 'Q839466', names: ["domino's", 'dominos', "domino's pizza"], cats: ['pizza'], order: 'https://www.dominos.com/en/pages/order/', dd: null, ue: 'dominos', app: "Domino's app" },
  papajohns:   { name: 'Papa Johns', qid: 'Q2759586', names: ['papa johns', "papa john's", "papa john's pizza"], cats: ['pizza'], order: 'https://www.papajohns.com/order/menu', dd: 'papa-johns', ue: 'papa-johns', app: 'Papa Johns app' },
  pizzahut:    { name: 'Pizza Hut', qid: 'Q191615', names: ['pizza hut'], cats: ['pizza', 'wings'], order: 'https://www.pizzahut.com/', dd: 'pizza-hut', ue: 'pizza-hut', app: 'Pizza Hut app' },
  littlecaesars:{ name: 'Little Caesars', qid: 'Q1393809', names: ['little caesars', 'little caesars pizza'], cats: ['pizza'], order: 'https://littlecaesars.com/en-us/', dd: 'little-caesars', ue: 'little-caesars', app: 'Little Caesars app' },
  cfa:         { name: 'Chick-fil-A', qid: 'Q491516', names: ['chick-fil-a', 'chick fil a', 'chickfila'], cats: ['chicken'], order: 'https://order.chick-fil-a.com/', dd: 'chick-fil-a', ue: 'chick-fil-a', app: 'Chick-fil-A app' },
  popeyes:     { name: 'Popeyes', qid: 'Q1330910', names: ['popeyes', 'popeyes louisiana kitchen'], cats: ['chicken', 'wings'], order: 'https://www.popeyes.com/', dd: 'popeyes', ue: 'popeyes', app: 'Popeyes app' },
  kfc:         { name: 'KFC', qid: 'Q524757', names: ['kfc', 'kentucky fried chicken'], cats: ['chicken'], order: 'https://www.kfc.com/', dd: 'kfc', ue: 'kfc', app: 'KFC app' },
  canes:       { name: "Raising Cane's", qid: 'Q7285144', names: ["raising cane's", 'raising canes', "raising cane's chicken fingers"], cats: ['chicken'], order: 'https://www.raisingcanes.com/', dd: 'raising-canes', ue: 'raising-canes-chicken-fingers', app: "Raising Cane's app" },
  arbys:       { name: "Arby's", qid: 'Q630866', names: ["arby's", 'arbys'], cats: ['subs', 'burgers'], order: 'https://www.arbys.com/', dd: 'arbys', ue: 'arbys', app: "Arby's app" },
  jerseymikes: { name: "Jersey Mike's", qid: 'Q6184897', names: ["jersey mike's", "jersey mike's subs", 'jersey mikes'], cats: ['subs'], order: 'https://www.jerseymikes.com/menu', dd: 'jersey-mikes-subs', ue: 'jersey-mikes', app: "Jersey Mike's app" },
  subway:      { name: 'Subway', qid: 'Q244457', names: ['subway'], cats: ['subs'], order: 'https://www.subway.com/en-us/menunutrition/menu', dd: 'subway', ue: 'subway', app: 'Subway app' },
  firehouse:   { name: 'Firehouse Subs', qid: 'Q5451873', names: ['firehouse subs'], cats: ['subs'], order: 'https://www.firehousesubs.com/', dd: 'firehouse-subs', ue: 'firehouse-subs', app: 'Firehouse app' },
  panera:      { name: 'Panera Bread', qid: 'Q7130852', names: ['panera bread', 'panera'], cats: ['breakfast', 'healthy', 'coffee'], order: 'https://www.panerabread.com/en-us/home.html', dd: 'panera-bread', ue: 'panera', app: 'Panera app' },
  starbucks:   { name: 'Starbucks', qid: 'Q37158', names: ['starbucks', 'starbucks coffee'], cats: ['coffee'], order: 'https://www.starbucks.com/menu', dd: 'starbucks', ue: 'starbucks', app: 'Starbucks app' },
  dunkin:      { name: "Dunkin'", qid: 'Q847743', names: ["dunkin'", 'dunkin', "dunkin' donuts", 'dunkin donuts'], cats: ['coffee', 'breakfast', 'dessert'], order: 'https://www.dunkindonuts.com/en/menu', dd: 'dunkin', ue: 'dunkin-donuts', app: "Dunkin' app" },
  ihop:        { name: 'IHOP', qid: 'Q1185675', names: ['ihop'], cats: ['breakfast'], order: 'https://www.ihop.com/en/menu', dd: 'ihop', ue: 'ihop', app: 'IHOP app' },
  cava:        { name: 'CAVA', qid: 'Q85751038', names: ['cava'], cats: ['healthy'], order: 'https://cava.com/', dd: 'cava', ue: 'cava', app: 'CAVA app' },
  sweetgreen:  { name: 'Sweetgreen', qid: 'Q18636413', names: ['sweetgreen'], cats: ['healthy'], order: 'https://order.sweetgreen.com/', dd: 'sweetgreen', ue: 'sweetgreen', app: 'Sweetgreen app' },
  panda:       { name: 'Panda Express', qid: 'Q1358690', names: ['panda express'], cats: ['asian', 'chicken'], order: 'https://www.pandaexpress.com/', dd: 'panda-express', ue: 'panda-express', app: 'Panda Express app' },
  crumbl:      { name: 'Crumbl', qid: 'Q106924414', names: ['crumbl', 'crumbl cookies'], cats: ['dessert'], order: 'https://crumblcookies.com/', dd: 'crumbl-cookies', ue: 'crumbl', app: 'Crumbl app' },
  dq:          { name: 'Dairy Queen', qid: 'Q1141226', names: ['dairy queen', 'dq', 'dairy queen grill & chill'], cats: ['dessert', 'burgers'], order: 'https://www.dairyqueen.com/en-us/', dd: 'dairy-queen', ue: 'dairy-queen', app: 'DQ app' }
};
for (const k in CHAINS) {
  const c = CHAINS[k];
  c.key = k;
  c.links = { order: c.order, doordash: c.dd ? 'https://www.doordash.com/search/store/' + c.dd + '/' : null, ubereats: c.ue ? 'https://www.ubereats.com/brand/' + c.ue : null };
}

const SOURCES = [
  { chain: 'bww', kind: 'official', url: 'https://www.buffalowildwings.com/promotions/' },
  { chain: 'dominos', kind: 'official', url: 'https://www.dominos.com/deals' },
  { chain: 'popeyes', kind: 'official', url: 'https://www.popeyes.com/offers' },
  { chain: 'littlecaesars', kind: 'official', url: 'https://littlecaesars.com/en-us/deals/' },
  { chain: 'pizzahut', kind: 'official', url: 'https://www.pizzahut.com/deals' },
  { chain: 'wendys', kind: 'official', url: 'https://www.wendys.com/deals' },
  { chain: 'chipotle', kind: 'official', url: 'https://www.chipotle.com/rewards' },
  { chain: 'starbucks', kind: 'official', url: 'https://www.starbucks.com/rewards' },
  { chain: 'dunkin', kind: 'official', url: 'https://www.dunkindonuts.com/en/dd-perks' },
  { chain: 'arbys', kind: 'official', url: 'https://www.arbys.com/deals/' },
  { chain: 'tacobell', kind: 'official', url: 'https://www.tacobell.com/rewards' },
  { chain: 'tacobell', kind: 'official', url: 'https://www.tacobell.com/food/deals-and-combos' },
  { chain: 'panera', kind: 'official', url: 'https://www.panerabread.com/en-us/mypanera.html' },
  { chain: 'wingstop', kind: 'official', url: 'https://www.wingstop.com/deals' },
  { chain: 'mcd', kind: 'official', url: 'https://www.mcdonalds.com/us/en-us/deals.html' },
  { chain: 'canes', kind: 'official', url: 'https://www.raisingcanes.com/caniac-club' },
  { chain: 'cava', kind: 'official', url: 'https://cava.com/rewards' },
  { chain: 'dq', kind: 'official', url: 'https://www.dairyqueen.com/en-us/deals/' },
  { chain: 'ihop', kind: 'official', url: 'https://www.ihop.com/en/offers' },
  { chain: 'jerseymikes', kind: 'official', url: 'https://www.jerseymikes.com/deals' },
  { chain: 'panda', kind: 'official', url: 'https://www.pandaexpress.com/rewards' },
  { chain: 'kfc', kind: 'official', url: 'https://www.kfc.com/deals' },
  { chain: 'papajohns', kind: 'official', url: 'https://www.papajohns.com/order/specials' }, // robots.txt disallows /order/ -> skipped automatically
  { chain: '*', kind: 'reported', url: 'https://www.mealslash.com/deals/this-week' },
  { chain: '*', kind: 'reported', url: 'https://www.fastfoodpost.com/deals/' }
];

function norm(s) { return String(s || '').toLowerCase().replace(/[\u2019\u0060\u00b4]/g, "'").replace(/[\u00ae\u2122]/g, '').replace(/\s+/g, ' ').trim(); }
function chainFromName(name) {
  const n = norm(name);
  if (!n) return null;
  for (const k in CHAINS) if (CHAINS[k].names.some(x => n === x || n === x.replace(/'/g, ''))) return k;
  for (const k in CHAINS) if (CHAINS[k].names.some(x => x.length > 3 && (n.startsWith(x + ' ') || n.replace(/'/g, '').startsWith(x.replace(/'/g, '') + ' ')))) return k;
  return null;
}
function chainFromTags(tags) {
  tags = tags || {};
  const qid = tags['brand:wikidata'];
  if (qid) for (const k in CHAINS) if (CHAINS[k].qid === qid) return k;
  return chainFromName(tags.brand) || chainFromName(tags.name);
}
module.exports = { CHAINS, SOURCES, chainFromName, chainFromTags, norm };
