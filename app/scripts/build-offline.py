# Builds a single self-contained offline HTML demo (bundled SAMPLE data only): /workspace/<SLUG>-offline.html
import base64, re, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); S = os.path.join(HERE, '..', 'site') + '/'
CFG = json.load(open(os.path.join(HERE, '..', 'app.config.json')))
OUT = os.path.join(HERE, '..', '..', CFG['SLUG'] + '-offline.html')
OPEN, CLOSE = '<' + 'script>', '<' + '/script>'
def b64(p, mime): return 'data:%s;base64,%s' % (mime, base64.b64encode(open(p, 'rb').read()).decode())
html = open(S + 'index.html').read()
html = html.replace('<link rel="stylesheet" href="css/styles.css">', '<style>' + open(S + 'css/styles.css').read() + '</style>')
html = html.replace('<link rel="manifest" href="manifest.webmanifest">', '')
for ic in ['icon-192.png', 'mark-128.png', 'apple-touch-icon.png', 'favicon-32.png', 'favicon-64.png', 'og.png']:
    html = html.replace('icons/' + ic, b64(S + 'icons/' + ic, 'image/png'))
imgs = {f[:-4]: b64(S + 'img/' + f, 'image/jpeg') for f in os.listdir(S + 'img') if f.endswith('.jpg')}
icon = b64(S + 'icons/icon-192.png', 'image/png')
off = dict(CFG, API_BASE='offline-none://', SNAPSHOT_PATH='offline-none://snapshot', OFFLINE=True)
parts = [OPEN + 'window.APP_CONFIG=' + json.dumps(off) + ';' + CLOSE] + [OPEN + open(S + 'js/' + j).read() + CLOSE for j in ['core.js', 'data.js', 'places.js']]
parts.append(OPEN + 'window.BB_IMG=' + json.dumps(imgs) + ';' + CLOSE)
parts.append(OPEN + open(S + 'js/app.js').read().replace('src="icons/icon-192.png"', 'src="' + icon + '"') + CLOSE)
start = html.index('<script src="js/config.js">'); end = html.index('<script src="js/app.js">'); end = html.index(CLOSE, end) + len(CLOSE)
html = html[:start] + '\n'.join(parts) + html[end:]
open(OUT, 'w').write(html)
print(OUT, os.path.getsize(OUT) // 1024, 'KB')
