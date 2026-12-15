const pw=require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
(async()=>{const b=await pw.chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();
p.on('pageerror',e=>console.log('ERR',e.message, e.stack&&e.stack.split('\n')[1]));p.on('console',m=>console.log('CON',m.type(),m.text()));
await p.goto(process.argv[2]||'http://localhost:8090/',{waitUntil:'networkidle'});await p.waitForTimeout(1200);
console.log('globals', await p.evaluate(()=>[typeof BBCore,typeof BBData,typeof BBPlaces,typeof BB].join())); console.log('cards',await p.$$eval('.card',c=>c.length), 'chips', await p.$$eval('.chip',c=>c.length));await b.close();})();