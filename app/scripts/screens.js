// 390x844 screenshots of Cheapos. Usage: node scripts/screens.js [baseUrl] [outDir]
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core'); }
const BASE = process.argv[2] || 'http://localhost:8091/';
const OUT = process.argv[3] || '/workspace/cheapos-screens';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  const shot = async (n, full) => { await page.waitForTimeout(500); await page.screenshot({ path: OUT + '/' + n + '.png', fullPage: !!full }); console.log('saved', n); };
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.APP && !window.APP.state.loading, null, { timeout: 60000 });
  const st = await page.evaluate(() => ({ mode: APP.state.mode, deals: APP.state.deals.length, local: APP.state.local.length, placesOk: APP.state.placesOk }));
  console.log('state', JSON.stringify(st));
  await shot('01-home'); await shot('01b-home-full', true);
  await page.fill('#q', 'wings'); await page.waitForTimeout(400); await shot('02-search-wings');
  console.log('wings results:', await page.$$eval('.results .card .item', els => els.map(e => e.textContent).slice(0, 6).join(' | ')));
  await page.fill('#q', ''); await page.waitForTimeout(300);
  const id = await page.evaluate(() => { const d = APP.state.deals.filter(x => x.code && x.store)[0] || APP.state.deals.filter(x => x.verified && x.store)[0] || APP.state.deals[0]; return d.id; });
  await page.evaluate(i => { location.hash = 'deal/' + encodeURIComponent(i); }, id); await page.waitForTimeout(600);
  await shot('03-detail-source');
  if (await page.$('.code-box .copy')) { await page.click('.code-box .copy'); await page.waitForTimeout(150); await shot('03b-copied-code'); }
  await page.evaluate(() => { document.getElementById('sheet').scrollTop = 520; }); await shot('04-detail-source-facts');
  await page.click('#sheetX'); await page.waitForTimeout(400);
  const id2 = await page.evaluate(() => { const d = APP.state.deals.filter(x => x.chainKey === 'wingstop' || x.chainKey === 'bww')[0]; return d && d.id; });
  if (id2) { await page.evaluate(i => { location.hash = 'deal/' + encodeURIComponent(i); }, id2); await page.waitForTimeout(600); await shot('05-detail-wings'); await page.click('#sheetX'); await page.waitForTimeout(400); }
  await page.click('#locBtn'); await page.waitForTimeout(400); await shot('06-location-picker');
  await page.click('[data-place="Chicago, IL"]');
  await page.waitForFunction(() => !APP.state.loading, null, { timeout: 60000 }); await page.waitForTimeout(800);
  console.log('chicago', JSON.stringify(await page.evaluate(() => ({ mode: APP.state.mode, deals: APP.state.deals.length, placesOk: APP.state.placesOk, label: APP.state.user.label }))));
  await shot('07-chicago');
  await page.click('#protoBtn'); await page.waitForTimeout(400); await shot('08-about-sources');
  console.log('ERRORS:', JSON.stringify(errors));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
