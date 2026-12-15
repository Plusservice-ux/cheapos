/* Beast Bites SAMPLE data. Prices, deals and codes are illustrative prototype data, NOT real offers.
 * Store coordinates are approximate areas near Woodbridge / Dale City / Lake Ridge / Dumfries / Potomac Mills, VA. */
(function (root) {
  var DD = function (s) { return 'https://www.doordash.com/search/store/' + s + '/'; };
  var UE = function (s) { return 'https://www.ubereats.com/brand/' + s; };
  var CHAINS = {
    wingstop:   { name: 'Wingstop', order: 'https://www.wingstop.com/order', dd: DD('wingstop'), ue: UE('wingstop'), app: 'Wingstop app' },
    bww:        { name: 'Buffalo Wild Wings', order: 'https://www.buffalowildwings.com/order', dd: DD('buffalo-wild-wings'), ue: UE('buffalo-wild-wings'), app: 'BWW app' },
    tacobell:   { name: 'Taco Bell', order: 'https://www.tacobell.com/food', dd: DD('taco-bell'), ue: UE('taco-bell'), app: 'Taco Bell app' },
    chipotle:   { name: 'Chipotle', order: 'https://www.chipotle.com/order', dd: DD('chipotle'), ue: UE('chipotle'), app: 'Chipotle app' },
    mcd:        { name: "McDonald's", order: 'https://www.mcdonalds.com/us/en-us/mobile-order-and-pay.html', dd: DD('mcdonalds'), ue: UE('mcdonalds'), app: "McDonald's app" },
    wendys:     { name: "Wendy's", order: 'https://order.wendys.com/', dd: DD('wendys'), ue: UE('wendys'), app: "Wendy's app" },
    bk:         { name: 'Burger King', order: 'https://www.bk.com/', dd: DD('burger-king'), ue: UE('burger-king'), app: 'BK app' },
    fiveguys:   { name: 'Five Guys', order: 'https://order.fiveguys.com/', dd: DD('five-guys'), ue: UE('five-guys'), app: 'Five Guys app' },
    dominos:    { name: "Domino's", order: 'https://www.dominos.com/en/pages/order/', dd: null, ue: UE('dominos'), app: "Domino's app" },
    papajohns:  { name: "Papa Johns", order: 'https://www.papajohns.com/order/menu', dd: DD('papa-johns'), ue: UE('papa-johns'), app: 'Papa Johns app' },
    pizzahut:   { name: 'Pizza Hut', order: 'https://www.pizzahut.com/', dd: DD('pizza-hut'), ue: UE('pizza-hut'), app: 'Pizza Hut app' },
    cfa:        { name: 'Chick-fil-A', order: 'https://order.chick-fil-a.com/', dd: DD('chick-fil-a'), ue: UE('chick-fil-a'), app: 'Chick-fil-A One app' },
    popeyes:    { name: 'Popeyes', order: 'https://www.popeyes.com/', dd: DD('popeyes'), ue: UE('popeyes'), app: 'Popeyes app' },
    canes:      { name: "Raising Cane's", order: 'https://www.raisingcanes.com/', dd: DD('raising-canes'), ue: UE('raising-canes-chicken-fingers'), app: "Raising Cane's app" },
    jerseymikes:{ name: "Jersey Mike's", order: 'https://www.jerseymikes.com/menu', dd: DD('jersey-mikes-subs'), ue: UE('jersey-mikes'), app: "Jersey Mike's app" },
    subway:     { name: 'Subway', order: 'https://www.subway.com/en-us/menunutrition/menu', dd: DD('subway'), ue: UE('subway'), app: 'Subway app' },
    panera:     { name: 'Panera Bread', order: 'https://www.panerabread.com/en-us/home.html', dd: DD('panera-bread'), ue: UE('panera'), app: 'Panera app' },
    starbucks:  { name: 'Starbucks', order: 'https://www.starbucks.com/menu', dd: DD('starbucks'), ue: UE('starbucks'), app: 'Starbucks app' },
    dunkin:     { name: "Dunkin'", order: 'https://www.dunkindonuts.com/en/menu', dd: DD('dunkin'), ue: UE('dunkin-donuts'), app: "Dunkin' app" },
    ihop:       { name: 'IHOP', order: 'https://www.ihop.com/en/menu', dd: DD('ihop'), ue: UE('ihop'), app: 'IHOP app' },
    cava:       { name: 'CAVA', order: 'https://cava.com/', dd: DD('cava'), ue: UE('cava'), app: 'CAVA app' },
    sweetgreen: { name: 'Sweetgreen', order: 'https://order.sweetgreen.com/', dd: DD('sweetgreen'), ue: UE('sweetgreen'), app: 'Sweetgreen app' },
    panda:      { name: 'Panda Express', order: 'https://www.pandaexpress.com/', dd: DD('panda-express'), ue: UE('panda-express'), app: 'Panda Express app' },
    crumbl:     { name: 'Crumbl', order: 'https://crumblcookies.com/', dd: DD('crumbl-cookies'), ue: UE('crumbl'), app: 'Crumbl app' },
    firehouse:  { name: 'Firehouse Subs', order: 'https://www.firehousesubs.com/', dd: DD('firehouse-subs'), ue: UE('firehouse-subs'), app: 'Firehouse app' },
    dq:         { name: 'Dairy Queen', order: 'https://www.dairyqueen.com/en-us/', dd: DD('dairy-queen'), ue: UE('dairy-queen'), app: 'DQ app' }
  };
  // Approximate store areas (sample)
  var L = {
    smoketown:  { lat: 38.6475, lng: -77.2905, area: 'Smoketown Rd · Woodbridge' },
    mills:      { lat: 38.6432, lng: -77.2950, area: 'Potomac Mills · Woodbridge' },
    millsN:     { lat: 38.6458, lng: -77.2988, area: 'Potomac Mills Rd · Woodbridge' },
    opitz:      { lat: 38.6462, lng: -77.2862, area: 'Opitz Blvd · Woodbridge' },
    stone:      { lat: 38.6260, lng: -77.2852, area: 'Stonebridge · Potomac Town Center' },
    stone2:     { lat: 38.6247, lng: -77.2878, area: 'Stonebridge · Potomac Town Center' },
    rt1n:       { lat: 38.6560, lng: -77.2560, area: 'Jefferson Davis Hwy (Rt 1) · Woodbridge' },
    rt1:        { lat: 38.6420, lng: -77.2650, area: 'Rt 1 · Woodbridge' },
    rt1s:       { lat: 38.6355, lng: -77.2700, area: 'Rt 1 & Featherstone · Woodbridge' },
    daleI95:    { lat: 38.6340, lng: -77.3020, area: 'Dale Blvd & I-95 · Dale City' },
    dale:       { lat: 38.6410, lng: -77.3200, area: 'Dale Blvd · Dale City' },
    daleW:      { lat: 38.6385, lng: -77.3390, area: 'Minnieville Rd · Dale City' },
    lake:       { lat: 38.6765, lng: -77.2895, area: "Tackett's Mill · Lake Ridge" },
    lakeW:      { lat: 38.6860, lng: -77.3140, area: 'Old Bridge Rd · Lake Ridge' },
    dumfries:   { lat: 38.5690, lng: -77.3240, area: 'Rt 234 · Dumfries' },
    dumfriesS:  { lat: 38.5655, lng: -77.3300, area: 'Dumfries Rd · Dumfries' },
    springfield:{ lat: 38.7770, lng: -77.1840, area: 'Springfield, VA (nearest)' }
  };
  function d(o) { return o; }
  var DEALS = [
    // ---------- WINGS ----------
    d({ id: 'ws-20off', chain: 'wingstop', loc: L.smoketown, item: '20 pc Boneless Wing Combo', cats: ['wings', 'chicken'], tags: ['boneless', 'lemon pepper', 'combo', 'fries'], type: 'code', code: 'WINGIT20', verified: true, price: 23.99, was: 29.99, unit: { n: 20, kind: 'wing' }, pickup: true, delivery: true, img: 'wings-2', expires: '2027-01-15', popular: 96, terms: 'Pickup orders in the app or wingstop.com. One use per account.', desc: 'Two flavors, large seasoned fries and two dips.' }),
    d({ id: 'ws-tue', chain: 'wingstop', loc: L.smoketown, item: 'Boneless Tuesday: 10 pc for $8', cats: ['wings', 'chicken'], tags: ['boneless', 'tuesday', 'cheap'], type: 'limited', price: 7.99, was: 12.49, unit: { n: 10, kind: 'wing' }, pickup: true, delivery: false, img: 'wings-1', expires: '2026-12-29', popular: 88, terms: 'Tuesdays only, in-store and app pickup.' }),
    d({ id: 'bww-bogo', chain: 'bww', loc: L.mills, item: 'BOGO Traditional Wings', cats: ['wings'], tags: ['bone-in', 'traditional', 'buffalo', 'bogo', 'game day'], type: 'limited', price: 15.49, was: 30.98, unit: { n: 20, kind: 'wing' }, pickup: true, delivery: true, img: 'wings-0', expires: '2026-12-31', popular: 92, terms: 'Buy one 10 ct, get one 10 ct free. Takeout via app.' }),
    d({ id: 'bww-club', chain: 'bww', loc: L.mills, item: 'Free 6 Boneless Wings with Blazin\' Rewards signup', cats: ['wings'], tags: ['boneless', 'rewards', 'free'], type: 'loyalty', price: 0, freeValue: 8.49, loyaltyStrength: 0.85, unit: { n: 6, kind: 'wing' }, pickup: true, delivery: false, img: 'wings-3', popular: 74, terms: 'New Blazin\' Rewards members, in the app. Sample offer.' }),
    d({ id: 'popeyes-wings', chain: 'popeyes', loc: L.rt1s, item: '12 pc Ghost Pepper Wings', cats: ['wings', 'chicken'], tags: ['spicy', 'bone-in', 'ghost pepper'], type: 'code', code: 'GHOST12', verified: false, price: 14.99, was: 18.99, unit: { n: 12, kind: 'wing' }, pickup: true, delivery: true, img: 'wings-1', expires: '2027-01-05', popular: 61, terms: 'App and online orders.' }),

    // ---------- TACOS / MEXICAN ----------
    d({ id: 'tb-luxe', chain: 'tacobell', loc: L.rt1n, item: '$7 Luxe Cravings Box', cats: ['tacos'], tags: ['box', 'crunchwrap', 'combo', 'cheap'], type: 'value', price: 7.00, cal: 1620, pickup: true, delivery: true, img: 'tacos-3', popular: 95, terms: 'Crunchwrap Supreme, Beefy 5-Layer, taco, chips & cheese, drink.' }),
    d({ id: 'tb-app', chain: 'tacobell', loc: L.daleW, item: 'Free Doritos Locos Taco for new Rewards members', cats: ['tacos'], tags: ['taco', 'free', 'rewards', 'doritos'], type: 'loyalty', price: 0, freeValue: 2.49, loyaltyStrength: 0.7, unit: { n: 1, kind: 'taco' }, pickup: true, delivery: false, img: 'tacos-2', popular: 70, terms: 'Join Taco Bell Rewards in the app. Sample offer.' }),
    d({ id: 'tb-tues', chain: 'tacobell', loc: L.rt1n, item: 'Taco Tuesday: Crunchy Taco 4-Pack', cats: ['tacos'], tags: ['taco', 'tuesday', 'crunchy'], type: 'limited', price: 5.00, was: 7.96, unit: { n: 4, kind: 'taco' }, pickup: true, delivery: true, img: 'tacos-0', expires: '2026-12-29', popular: 84, terms: 'Tuesdays via app.' }),
    d({ id: 'chip-bogo', chain: 'chipotle', loc: L.stone, item: 'Burrito Bowl, $4 off with code', cats: ['tacos', 'healthy'], tags: ['bowl', 'burrito', 'chicken', 'protein'], type: 'code', code: 'BOWL4OFF', verified: true, price: 7.45, was: 11.45, cal: 1050, pickup: true, delivery: true, img: 'healthy-3', expires: '2027-01-10', popular: 90, terms: 'Digital pickup orders only. Rewards members.' }),
    d({ id: 'chip-guac', chain: 'chipotle', loc: L.stone, item: 'Free guac on your birthday + rewards signup chips', cats: ['tacos'], tags: ['guac', 'free', 'rewards', 'chips'], type: 'loyalty', price: 0, freeValue: 4.25, loyaltyStrength: 0.6, pickup: true, delivery: false, img: 'tacos-1', popular: 58, terms: 'Chipotle Rewards members. Sample offer.' }),

    // ---------- BURGERS ----------
    d({ id: 'mcd-app', chain: 'mcd', loc: L.rt1, item: '20% off any order $10+ in app', cats: ['burgers', 'breakfast'], tags: ['big mac', 'fries', 'nuggets', 'app deal'], type: 'code', code: 'MCAPP20', verified: true, price: 10.39, was: 12.99, pickup: true, delivery: true, img: 'burger-3', expires: '2026-12-27', popular: 93, terms: 'Mobile order & pay, once per week. Sample.' }),
    d({ id: 'mcd-5', chain: 'mcd', loc: L.dumfries, item: '$5 Meal Deal (McDouble, 4 pc nuggets, fries, drink)', cats: ['burgers', 'chicken'], tags: ['mcdouble', 'nuggets', 'value meal', 'cheap'], type: 'value', price: 5.00, cal: 1150, pickup: true, delivery: true, img: 'burger-1', popular: 89, terms: 'Participating restaurants.' }),
    d({ id: 'mcd-fries', chain: 'mcd', loc: L.rt1, item: 'Free Large Fries Fridays ($1 purchase)', cats: ['burgers'], tags: ['fries', 'free', 'friday'], type: 'loyalty', price: 1.00, freeValue: 4.19, loyaltyStrength: 0.8, pickup: true, delivery: false, img: 'burger-1', popular: 81, terms: 'MyMcDonald\'s Rewards, app only, Fridays.' }),
    d({ id: 'wendys-bigbag', chain: 'wendys', loc: L.daleI95, item: 'Biggie Bag: Bacon Double Stack combo', cats: ['burgers'], tags: ['bacon', 'nuggets', 'value', 'combo', 'cheap'], type: 'value', price: 6.00, cal: 1340, pickup: true, delivery: true, img: 'burger-2', popular: 86, terms: 'Includes burger, 4 pc nuggets, fries, drink.' }),
    d({ id: 'wendys-bacon', chain: 'wendys', loc: L.daleI95, item: '$3 off any Baconator via app', cats: ['burgers'], tags: ['baconator', 'bacon', 'app deal'], type: 'code', code: 'BACON3', verified: true, price: 6.29, was: 9.29, pickup: true, delivery: true, img: 'burger-0', expires: '2027-01-03', popular: 72, terms: 'App offers tab. Pickup only.' }),
    d({ id: 'bk-whopper', chain: 'bk', loc: L.rt1n, item: 'Whopper for $1 with any purchase (Royal Perks)', cats: ['burgers'], tags: ['whopper', 'rewards', 'cheap'], type: 'loyalty', price: 1.00, freeValue: 5.49, loyaltyStrength: 0.85, pickup: true, delivery: false, img: 'burger-3', popular: 79, terms: 'Royal Perks members in app. Sample.' }),
    d({ id: 'bk-duo', chain: 'bk', loc: L.rt1n, item: '$5 Duo: 2 Whopper Jr + 2 small fries', cats: ['burgers'], tags: ['whopper jr', 'duo', 'cheap'], type: 'limited', price: 5.00, was: 9.38, pickup: true, delivery: true, img: 'burger-2', expires: '2027-01-12', popular: 67, terms: 'Limited time.' }),
    d({ id: 'fg-little', chain: 'fiveguys', loc: L.millsN, item: 'Little Cheeseburger + Little Fries', cats: ['burgers'], tags: ['cheeseburger', 'fries', 'cajun'], type: 'code', code: 'FIVE2OFF', verified: false, price: 13.49, was: 15.49, cal: 1450, pickup: true, delivery: true, img: 'burger-0', expires: '2027-01-20', popular: 64, terms: 'Online orders only. Sample code.' }),

    // ---------- PIZZA ----------
    d({ id: 'dom-mix', chain: 'dominos', loc: L.lake, item: 'Mix & Match: any 2 for $6.99 each', cats: ['pizza', 'wings'], tags: ['medium pizza', 'wings', 'pasta', 'carryout'], type: 'value', price: 13.98, cal: 3200, pickup: true, delivery: true, img: 'pizza-0', popular: 91, terms: 'Pick two or more: medium 2-topping pizza, 8 pc wings, pasta, sandwiches.' }),
    d({ id: 'dom-carry', chain: 'dominos', loc: L.lake, item: 'Carryout Large 3-Topping Pizza', cats: ['pizza'], tags: ['large pizza', 'carryout', 'pepperoni'], type: 'code', code: '9193', verified: true, price: 9.99, was: 18.99, unit: { n: 1, kind: 'pizza' }, pickup: true, delivery: false, img: 'pizza-3', expires: '2027-01-31', popular: 94, terms: 'Carryout only. Enter coupon code at checkout. Sample code.' }),
    d({ id: 'pj-50', chain: 'papajohns', loc: L.dale, item: '50% off regular-menu-price pizzas', cats: ['pizza'], tags: ['large pizza', 'pepperoni', 'half off'], type: 'code', code: 'HALFPIE', verified: true, price: 9.50, was: 18.99, unit: { n: 1, kind: 'pizza' }, pickup: true, delivery: true, img: 'pizza-1', expires: '2026-12-20', popular: 87, terms: 'Online/app, Papa Rewards. Sample code.' }),
    d({ id: 'pj-free', chain: 'papajohns', loc: L.dale, item: 'Free Garlic Knots with Papa Rewards signup', cats: ['pizza'], tags: ['garlic knots', 'free', 'rewards'], type: 'loyalty', price: 0, freeValue: 6.99, loyaltyStrength: 0.7, pickup: true, delivery: true, img: 'pizza-2', popular: 55, terms: 'New members. Sample offer.' }),
    d({ id: 'ph-big', chain: 'pizzahut', loc: L.dumfriesS, item: 'Big Dinner Box: 2 pizzas, wings, breadsticks', cats: ['pizza', 'wings'], tags: ['box', 'family', 'breadsticks', 'bundle'], type: 'value', price: 27.99, cal: 6900, pickup: true, delivery: true, img: 'pizza-2', popular: 76, terms: 'Feeds 4-5.' }),
    d({ id: 'ph-tastemaker', chain: 'pizzahut', loc: L.dumfriesS, item: 'Large Tastemaker (up to 3 toppings)', cats: ['pizza'], tags: ['large pizza', 'tastemaker'], type: 'limited', price: 10.99, was: 19.49, unit: { n: 1, kind: 'pizza' }, pickup: true, delivery: true, img: 'pizza-3', expires: '2027-01-04', popular: 69, terms: 'Carryout or delivery.' }),

    // ---------- CHICKEN ----------
    d({ id: 'cfa-nug', chain: 'cfa', loc: L.opitz, item: 'Free 8 ct Nuggets for new Chick-fil-A One members', cats: ['chicken'], tags: ['nuggets', 'free', 'rewards'], type: 'loyalty', price: 0, freeValue: 5.65, loyaltyStrength: 0.9, unit: { n: 8, kind: 'nugget' }, pickup: true, delivery: false, img: 'chicken-1', popular: 90, terms: 'App signup reward. Sample offer.' }),
    d({ id: 'cfa-tray', chain: 'cfa', loc: L.opitz, item: '30 ct Nugget Tray (party value)', cats: ['chicken'], tags: ['nuggets', 'tray', 'catering', 'party'], type: 'value', price: 19.95, unit: { n: 30, kind: 'nugget' }, pickup: true, delivery: true, img: 'chicken-2', popular: 63, terms: 'Order ahead for pickup.' }),
    d({ id: 'pop-bigbox', chain: 'popeyes', loc: L.rt1s, item: '$6 Big Box: 2 pc chicken + 2 sides + biscuit', cats: ['chicken'], tags: ['fried chicken', 'box', 'biscuit', 'cheap'], type: 'value', price: 6.00, cal: 1410, pickup: true, delivery: true, img: 'chicken-0', popular: 85, terms: 'Bone-in, mixed.' }),
    d({ id: 'pop-sand', chain: 'popeyes', loc: L.rt1s, item: 'Chicken Sandwich combo $2 off', cats: ['chicken'], tags: ['chicken sandwich', 'spicy', 'combo'], type: 'code', code: 'SANDO2', verified: true, price: 8.49, was: 10.49, pickup: true, delivery: true, img: 'chicken-3', expires: '2027-01-08', popular: 73, terms: 'App and online. Sample code.' }),
    d({ id: 'canes-box', chain: 'canes', loc: L.opitz, item: 'Box Combo: 4 fingers, fries, toast, slaw, drink', cats: ['chicken'], tags: ['tenders', 'fingers', 'box', 'canes sauce'], type: 'value', price: 11.99, unit: { n: 4, kind: 'tender' }, cal: 1250, pickup: true, delivery: true, img: 'chicken-0', popular: 88, terms: 'Everyday price.' }),
    d({ id: 'canes-club', chain: 'canes', loc: L.opitz, item: 'Free Box Combo after Caniac Club signup', cats: ['chicken'], tags: ['tenders', 'free', 'rewards', 'caniac'], type: 'loyalty', price: 0, freeValue: 11.99, loyaltyStrength: 0.95, unit: { n: 4, kind: 'tender' }, pickup: true, delivery: false, img: 'chicken-2', popular: 83, terms: 'Caniac Club welcome reward, in the app. Sample offer.' }),

    // ---------- SUBS ----------
    d({ id: 'jm-bogo', chain: 'jerseymikes', loc: L.lake, item: 'Buy any Giant sub, get a Regular for $3', cats: ['subs'], tags: ['sub', 'sandwich', 'giant', 'mikes way', 'cheesesteak'], type: 'code', code: 'GIANT3', verified: true, price: 18.20, was: 25.10, pickup: true, delivery: true, img: 'subs-1', expires: '2027-01-14', popular: 82, terms: 'Online orders, participating Lake Ridge store. Sample code.' }),
    d({ id: 'sub-fl', chain: 'subway', loc: L.dumfries, item: 'Footlong for $6.99 with code', cats: ['subs'], tags: ['footlong', 'sub', 'sandwich'], type: 'code', code: 'FL699', verified: true, price: 6.99, was: 11.49, cal: 960, pickup: true, delivery: true, img: 'subs-0', expires: '2027-01-02', popular: 89, terms: 'App or subway.com. Sample code.' }),
    d({ id: 'sub-bogo', chain: 'subway', loc: L.dumfries, item: 'BOGO 50% off Footlongs (Subway MVP Rewards)', cats: ['subs'], tags: ['footlong', 'bogo', 'rewards'], type: 'loyalty', price: 16.48, was: 22.98, freeValue: 6.50, loyaltyStrength: 0.6, pickup: true, delivery: false, img: 'subs-3', popular: 60, terms: 'Members, app only. Sample.' }),
    d({ id: 'fh-medium', chain: 'firehouse', loc: L.dale, item: 'Free medium sub on your birthday', cats: ['subs'], tags: ['sub', 'free', 'rewards', 'birthday'], type: 'loyalty', price: 0, freeValue: 10.29, loyaltyStrength: 0.75, pickup: true, delivery: false, img: 'subs-2', popular: 52, terms: 'Firehouse Rewards. Sample.' }),
    d({ id: 'fh-hook', chain: 'firehouse', loc: L.dale, item: 'Hook & Ladder large + chips & drink', cats: ['subs'], tags: ['sub', 'turkey', 'ham', 'combo'], type: 'limited', price: 13.49, was: 16.79, pickup: true, delivery: true, img: 'subs-1', expires: '2026-12-31', popular: 47, terms: 'Limited time combo price.' }),

    // ---------- BREAKFAST ----------
    d({ id: 'ihop-pan', chain: 'ihop', loc: L.mills, item: 'Free Short Stack with International Bank of Pancakes signup', cats: ['breakfast'], tags: ['pancakes', 'free', 'rewards', 'brunch'], type: 'loyalty', price: 0, freeValue: 6.99, loyaltyStrength: 0.85, pickup: true, delivery: false, img: 'breakfast-1', popular: 71, terms: 'IHOP rewards signup. Sample.' }),
    d({ id: 'ihop-combo', chain: 'ihop', loc: L.mills, item: '$6 House Combo (pancakes, eggs, bacon)', cats: ['breakfast'], tags: ['pancakes', 'eggs', 'bacon', 'combo', 'cheap'], type: 'value', price: 6.00, cal: 1080, pickup: true, delivery: true, img: 'breakfast-2', popular: 77, terms: 'Weekdays, to-go.' }),
    d({ id: 'mcd-bfast', chain: 'mcd', loc: L.rt1, item: '2 for $3.99 Breakfast Mix & Match', cats: ['breakfast'], tags: ['mcmuffin', 'sausage', 'biscuit', 'egg', 'cheap'], type: 'value', price: 3.99, cal: 860, pickup: true, delivery: true, img: 'breakfast-3', popular: 80, terms: 'Until 10:30am.' }),
    d({ id: 'panera-sip', chain: 'panera', loc: L.stone2, item: 'Bagel + coffee: $2 off with MyPanera', cats: ['breakfast', 'coffee'], tags: ['bagel', 'coffee', 'rewards'], type: 'code', code: 'MORNING2', verified: false, price: 5.29, was: 7.29, pickup: true, delivery: true, img: 'breakfast-0', expires: '2027-01-09', popular: 54, terms: 'Rapid pickup only. Sample code.' }),
    d({ id: 'dunkin-wake', chain: 'dunkin', loc: L.rt1n, item: 'Wake-Up Wrap 2 for $3', cats: ['breakfast'], tags: ['wrap', 'egg', 'bacon', 'cheap'], type: 'limited', price: 3.00, was: 4.98, pickup: true, delivery: true, img: 'breakfast-2', expires: '2027-01-06', popular: 66, terms: 'Limited time at participating Dunkin\'.' }),

    // ---------- COFFEE ----------
    d({ id: 'sbux-bogo', chain: 'starbucks', loc: L.lakeW, item: 'BOGO handcrafted drinks after 12pm', cats: ['coffee'], tags: ['latte', 'frappuccino', 'bogo', 'refresher'], type: 'limited', price: 6.45, was: 12.90, pickup: true, delivery: false, img: 'coffee-1', expires: '2026-12-24', popular: 92, terms: 'Starbucks Rewards members, app only, Thursdays. Sample.' }),
    d({ id: 'sbux-star', chain: 'starbucks', loc: L.lakeW, item: 'Free drink after 100 Stars (Starbucks Rewards)', cats: ['coffee'], tags: ['latte', 'free', 'rewards', 'stars'], type: 'loyalty', price: 0, freeValue: 6.45, loyaltyStrength: 0.65, pickup: true, delivery: false, img: 'coffee-3', popular: 68, terms: 'Earn Stars per $1. Sample.' }),
    d({ id: 'dunkin-cold', chain: 'dunkin', loc: L.rt1n, item: 'Any size cold brew $3 with code', cats: ['coffee'], tags: ['cold brew', 'iced coffee'], type: 'code', code: 'COLD3', verified: true, price: 3.00, was: 4.79, pickup: true, delivery: true, img: 'coffee-2', expires: '2027-01-11', popular: 78, terms: 'Dunkin\' Rewards, on-the-go ordering. Sample code.' }),
    d({ id: 'mcd-coffee', chain: 'mcd', loc: L.dumfries, item: '$1 any size iced coffee', cats: ['coffee'], tags: ['iced coffee', 'cheap'], type: 'value', price: 1.00, pickup: true, delivery: false, img: 'coffee-0', popular: 59, terms: 'App deal, participating restaurants.' }),
    d({ id: 'panera-sip-club', chain: 'panera', loc: L.stone2, item: 'Unlimited Sip Club: first month free', cats: ['coffee'], tags: ['coffee', 'tea', 'free', 'subscription'], type: 'loyalty', price: 0, freeValue: 14.99, loyaltyStrength: 0.9, pickup: true, delivery: false, img: 'coffee-1', popular: 62, terms: 'Cancel anytime. Sample offer.' }),

    // ---------- HEALTHY ----------
    d({ id: 'cava-bowl', chain: 'cava', loc: L.stone, item: 'Greens + Grains Bowl, $3 off first app order', cats: ['healthy'], tags: ['bowl', 'salad', 'mediterranean', 'protein'], type: 'code', code: 'CAVA3', verified: true, price: 10.95, was: 13.95, cal: 780, pickup: true, delivery: true, img: 'healthy-0', expires: '2027-01-31', popular: 84, terms: 'New CAVA accounts. Sample code.' }),
    d({ id: 'sg-salad', chain: 'sweetgreen', loc: L.springfield, item: 'Harvest Bowl, free delivery + $4 off', cats: ['healthy'], tags: ['salad', 'bowl', 'greens', 'veggie'], type: 'code', code: 'GREEN4', verified: false, price: 12.45, was: 16.45, cal: 705, pickup: true, delivery: true, img: 'healthy-1', expires: '2027-01-18', popular: 57, terms: 'Nearest store is Springfield. Sample code.' }),
    d({ id: 'panera-salad', chain: 'panera', loc: L.stone2, item: 'You Pick 2: salad + soup', cats: ['healthy'], tags: ['salad', 'soup', 'pick 2'], type: 'value', price: 11.29, cal: 690, pickup: true, delivery: true, img: 'healthy-2', popular: 65, terms: 'Everyday.' }),
    d({ id: 'chip-lifestyle', chain: 'chipotle', loc: L.stone, item: 'High Protein Bowl (double chicken)', cats: ['healthy', 'tacos'], tags: ['protein', 'bowl', 'double chicken'], type: 'value', price: 12.70, cal: 900, pickup: true, delivery: true, img: 'healthy-3', popular: 60, terms: 'Everyday menu.' }),

    // ---------- ASIAN ----------
    d({ id: 'panda-bigger', chain: 'panda', loc: L.mills, item: 'Bigger Plate: 3 entrees + side', cats: ['asian', 'chicken'], tags: ['orange chicken', 'chow mein', 'fried rice', 'teriyaki'], type: 'value', price: 11.70, cal: 1500, pickup: true, delivery: true, img: 'asian-1', popular: 86, terms: 'Everyday price.' }),
    d({ id: 'panda-family', chain: 'panda', loc: L.mills, item: 'Family Meal $5 off with code', cats: ['asian'], tags: ['orange chicken', 'family', 'lo mein'], type: 'code', code: 'PANDA5', verified: true, price: 38.50, was: 43.50, pickup: true, delivery: true, img: 'asian-0', expires: '2027-01-07', popular: 70, terms: 'Online orders only. Sample code.' }),
    d({ id: 'panda-free', chain: 'panda', loc: L.mills, item: 'Free Orange Chicken entree with Panda Rewards signup', cats: ['asian', 'chicken'], tags: ['orange chicken', 'free', 'rewards'], type: 'loyalty', price: 0, freeValue: 5.40, loyaltyStrength: 0.8, pickup: true, delivery: false, img: 'asian-2', popular: 75, terms: 'New members. Sample.' }),

    // ---------- DESSERT ----------
    d({ id: 'crumbl-4', chain: 'crumbl', loc: L.stone2, item: '4-Pack Cookies, $3 off with code', cats: ['dessert'], tags: ['cookie', 'cookies', '4 pack', 'sweet'], type: 'code', code: 'CRUMB3', verified: false, price: 16.99, was: 19.99, unit: { n: 4, kind: 'cookie' }, pickup: true, delivery: true, img: 'dessert-0', expires: '2027-01-17', popular: 73, terms: 'App pickup. Sample code.' }),
    d({ id: 'dunkin-dozen', chain: 'dunkin', loc: L.rt1n, item: 'Dozen donuts for $9.99', cats: ['dessert', 'breakfast'], tags: ['donut', 'donuts', 'dozen'], type: 'limited', price: 9.99, was: 14.99, unit: { n: 12, kind: 'donut' }, pickup: true, delivery: true, img: 'dessert-1', expires: '2026-12-31', popular: 80, terms: 'Limited time at participating stores.' }),
    d({ id: 'dq-blizzard', chain: 'dq', loc: L.dumfriesS, item: 'BOGO Blizzard for $0.99', cats: ['dessert'], tags: ['blizzard', 'ice cream', 'shake', 'bogo'], type: 'code', code: 'BLIZZ99', verified: true, price: 6.48, was: 11.98, pickup: true, delivery: true, img: 'dessert-2', expires: '2026-12-28', popular: 79, terms: 'DQ app deal. Sample code.' }),
    d({ id: 'cfa-shake', chain: 'cfa', loc: L.opitz, item: 'Peppermint Chocolate Chip Milkshake (seasonal)', cats: ['dessert'], tags: ['shake', 'milkshake', 'peppermint', 'seasonal'], type: 'limited', price: 4.99, was: 5.59, pickup: true, delivery: true, img: 'dessert-3', expires: '2027-01-02', popular: 56, terms: 'Seasonal, while it lasts.' })
  ];
  DEALS.forEach(function (x) {
    var c = CHAINS[x.chain];
    x.chainKey = x.chain; x.chain = c.name; x.links = { order: c.order, doordash: c.dd, ubereats: c.ue }; x.app = c.app;
  });
  var data = { CHAINS: CHAINS, DEALS: DEALS, AREAS: L };
  if (typeof module === 'object' && module.exports) module.exports = data; else root.BBData = data;
})(typeof self !== 'undefined' ? self : this);
