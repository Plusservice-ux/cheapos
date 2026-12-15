// Stamps app.config.json (the ONE place the app name lives) into every file that needs it.
// Run after changing the name: node scripts/apply-config.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SITE = path.join(ROOT, 'site');
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.config.json'), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// 1) runtime config for the browser
const pub = { APP_NAME: CFG.APP_NAME, SHORT_NAME: CFG.SHORT_NAME, TAGLINE: CFG.TAGLINE, API_BASE: CFG.API_BASE, SNAPSHOT_PATH: CFG.SNAPSHOT_PATH, VERIFIED_DAYS: CFG.VERIFIED_DAYS };
fs.writeFileSync(path.join(SITE, 'js', 'config.js'), '/* Generated from app.config.json by scripts/apply-config.js. Edit app.config.json, not this file. */\nwindow.APP_CONFIG = ' + JSON.stringify(pub, null, 2) + ';\n');
// 2) index.html: title, meta tags and every element marked data-cfg="KEY"
let html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
html = html.replace(/<title>[^<]*<\/title>/, '<title>' + esc(CFG.APP_NAME + ' · ' + CFG.TAGLINE) + '</title>')
  .replace(/(<meta name="description" content=")[^"]*/, '$1' + esc(CFG.APP_NAME + ': ' + CFG.TAGLINE + '. Real restaurant deals, codes and rewards near you, with sources.'))
  .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*/, '$1' + esc(CFG.SHORT_NAME))
  .replace(/(<meta name="theme-color" content=")[^"]*/, '$1' + esc(CFG.THEME_COLOR))
  .replace(/(<meta property="og:title" content=")[^"]*/, '$1' + esc(CFG.APP_NAME))
  .replace(/(<meta property="og:description" content=")[^"]*/, '$1' + esc(CFG.TAGLINE))
  .replace(/(data-cfg="(\w+)"[^>]*>)[^<]*/g, (m, open, key) => open + esc(CFG[key] != null ? CFG[key] : ''))
  .replace(/(aria-label=")[^"]*( home")/, '$1' + esc(CFG.APP_NAME) + '$2');
fs.writeFileSync(path.join(SITE, 'index.html'), html);
// 3) manifest
const manPath = path.join(SITE, 'manifest.webmanifest');
const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
man.name = CFG.APP_NAME; man.short_name = CFG.SHORT_NAME; man.description = CFG.TAGLINE + '. Real food deals, codes and rewards near you.';
man.theme_color = CFG.THEME_COLOR; man.background_color = CFG.THEME_COLOR;
fs.writeFileSync(manPath, JSON.stringify(man, null, 2));
console.log('Applied config: ' + CFG.APP_NAME + ' (' + CFG.SLUG + ')');
