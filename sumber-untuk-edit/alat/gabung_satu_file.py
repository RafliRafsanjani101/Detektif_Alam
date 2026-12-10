"""Gabungkan folder versi web menjadi SATU file HTML (untuk dibuka langsung di HP)."""
import sys, os, base64, json, re
src, out = sys.argv[1], sys.argv[2]
html = open(os.path.join(src, 'index.html'), encoding='utf-8').read()
def b64(p): return base64.b64encode(open(os.path.join(src, p), 'rb').read()).decode()
# font -> data URI
for f in os.listdir(os.path.join(src, 'font')):
    html = html.replace(f'url("font/{f}")', f'url("data:font/woff2;base64,{b64("font/" + f)}")')
# suara -> data URI
suara = {f'suara/{f}': 'data:audio/mpeg;base64,' + b64('suara/' + f) for f in sorted(os.listdir(os.path.join(src, 'suara')))}
def aman(js): return js.replace('</script', '<\\/script')
blok = '<script>window.SUARA_DATA = ' + json.dumps(suara) + ';</script>\n'
for nm in ['aset', 'runtime', 'game']:
    js = open(os.path.join(src, 'js', nm + '.js'), encoding='utf-8').read()
    blok += '<script>\n' + aman(js) + '\n</script>\n'
html = html.replace('<script src="js/aset.js"></script>\n<script src="js/runtime.js"></script>\n<script src="js/game.js"></script>\n', blok)
assert 'src="js/' not in html and 'url("font/' not in html, 'masih ada file luar'
open(out, 'w', encoding='utf-8').write(html)
print(out, round(len(html) / 1e6, 2), 'MB')
