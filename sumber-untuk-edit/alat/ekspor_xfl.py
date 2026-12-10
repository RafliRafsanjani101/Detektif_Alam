"""Ekspor XFL (Detektif Alam) -> aset.js untuk runtime web."""
import sys, re, json, glob, os
import xml.etree.ElementTree as ET
NS = '{http://ns.adobe.com/xfl/2008/}'
src_dir, out = sys.argv[1], sys.argv[2]

def num(s):
    if s[0] == '#':
        a, _, b = s[1:].partition('.')
        i = int(a or '0', 16)
        if i >= 0x80000000: i -= 0x100000000
        return i + (int(b, 16) / 16 ** len(b) if b else 0)
    return float(s) / 20

TOK = re.compile(r'[!|/\[\]]|S\d|#[0-9A-Fa-f]+(?:\.[0-9A-Fa-f]+)?|-?\d+(?:\.\d+)?')

def parse_edges(s):
    """-> list of segments (p0, ctrl or None, p1)"""
    toks = TOK.findall(s)
    segs = []; cur = None; i = 0
    while i < len(toks):
        t = toks[i]
        if t == '!':
            cur = (num(toks[i+1]), num(toks[i+2])); i += 3
        elif t in '|/':
            p = (num(toks[i+1]), num(toks[i+2])); segs.append((cur, None, p)); cur = p; i += 3
        elif t in '[]':
            c = (num(toks[i+1]), num(toks[i+2])); p = (num(toks[i+3]), num(toks[i+4]))
            segs.append((cur, c, p)); cur = p; i += 5
        else:
            i += 1
    return segs

def key(p): return (round(p[0] * 100), round(p[1] * 100))
def fmt(v): 
    r = round(v, 2)
    return str(int(r)) if r == int(r) else str(r)

def loops_to_d(segs):
    by_start = {}
    for idx, s in enumerate(segs):
        by_start.setdefault(key(s[0]), []).append(idx)
    used = [False] * len(segs); parts = []
    for i0 in range(len(segs)):
        if used[i0]: continue
        used[i0] = True
        s = segs[i0]; start = key(s[0])
        d = ['M', fmt(s[0][0]), fmt(s[0][1])]
        while True:
            if s[1] is None: d += ['L', fmt(s[2][0]), fmt(s[2][1])]
            else: d += ['Q', fmt(s[1][0]), fmt(s[1][1]), fmt(s[2][0]), fmt(s[2][1])]
            k = key(s[2])
            if k == start: break
            nxt = None
            for j in by_start.get(k, []):
                if not used[j]: nxt = j; break
            if nxt is None: break
            used[nxt] = True; s = segs[nxt]
        d.append('Z'); parts.append(' '.join(d))
    return ' '.join(parts)

def color(el):
    c = el.get('color', '#000000'); a = float(el.get('alpha', '1'))
    return c, a

def bbox_of(segs, pad=0):
    xs = []; ys = []
    for a, c, b in segs:
        for p in (a, c, b):
            if p: xs.append(p[0]); ys.append(p[1])
    if not xs: return None
    return [min(xs) - pad, min(ys) - pad, max(xs) + pad, max(ys) + pad]

def matrix(el):
    m = el.find(NS + 'matrix')
    if m is None: return [1, 0, 0, 1, 0, 0]
    M = m.find(NS + 'Matrix')
    return [float(M.get(k, d)) for k, d in (('a', 1), ('b', 0), ('c', 0), ('d', 1), ('tx', 0), ('ty', 0))]

def shape(el):
    fills = {}; strokes = {}
    for fs in el.iter(NS + 'FillStyle'):
        sc = fs[0]
        if sc.tag != NS + 'SolidColor': print('WARN fill', sc.tag)
        fills[fs.get('index')] = color(sc)
    for ss in el.iter(NS + 'StrokeStyle'):
        st = ss[0]; sc = st.find('.//' + NS + 'SolidColor')
        c, a = color(sc) if sc is not None else ('#000000', 1)
        strokes[ss.get('index')] = (c, a, float(st.get('weight', '1')), st.get('caps', 'round'), st.get('joints', 'round'))
    fseg = {}; sseg = {}; allseg = []
    for e in el.iter(NS + 'Edge'):
        segs = parse_edges(e.get('edges', ''))
        allseg += segs
        f0, f1, sk = e.get('fillStyle0'), e.get('fillStyle1'), e.get('strokeStyle')
        if f1: fseg.setdefault(f1, []).extend(segs)
        if f0: fseg.setdefault(f0, []).extend([(b, c, a) for a, c, b in reversed(segs)])
        if sk: sseg.setdefault(sk, []).extend(segs)
    paths = []
    for idx in sorted(fseg, key=int):
        c, a = fills.get(idx, ('#000000', 1))
        paths.append({'d': loops_to_d(fseg[idx]), 'f': c, 'a': round(a, 4)})
    pad = 0
    for idx in sorted(sseg, key=int):
        c, a, w, cap, join = strokes[idx]; pad = max(pad, w / 2)
        d = []
        for p0, cc, p1 in sseg[idx]:
            d += ['M', fmt(p0[0]), fmt(p0[1])]
            d += (['Q', fmt(cc[0]), fmt(cc[1])] if cc else ['L']) + [fmt(p1[0]), fmt(p1[1])]
        paths.append({'d': ' '.join(d), 's': c, 'a': round(a, 4), 'w': w, 'cap': cap, 'join': join})
    res = {'t': 's', 'p': paths, 'b': bbox_of(allseg, pad)}
    m = matrix(el)
    if m != [1, 0, 0, 1, 0, 0]: res['m'] = m
    return res

FACES = {}
def text(el):
    runs = []
    for r in el.iter(NS + 'DOMTextRun'):
        a = r.find('.//' + NS + 'DOMTextAttrs')
        ch = r.find(NS + 'characters').text or ''
        face = a.get('face', 'Calibri'); FACES[face] = 1
        runs.append({'c': ch.replace('\r', '\n'), 'face': face, 'size': float(a.get('size', '12')),
                     'col': a.get('fillColor', '#000000'), 'al': a.get('alignment', 'left'),
                     'lh': float(a.get('lineHeight', '0')) or None, 'ls': float(a.get('letterSpacing', '0')),
                     'ind': float(a.get('indent', '0')), 'lm': float(a.get('leftMargin', '0'))})
    extra = {k: v for k, v in el.attrib.items() if k not in ('width', 'height', 'isSelectable', 'autoExpand')}
    if extra: print('WARN text attrs', extra)
    return {'t': 'x', 'm': matrix(el), 'w': float(el.get('width', '0')), 'h': float(el.get('height', '0')),
            'auto': el.get('autoExpand') == 'true', 'r': runs}

def inst(el):
    return {'t': 'i', 'sym': el.get('libraryItemName'), 'n': el.get('name') or '', 'm': matrix(el)}

def elements(frame):
    els = []
    E = frame.find(NS + 'elements')
    if E is None: return els
    for el in E:
        tag = el.tag[len(NS):]
        if tag == 'DOMShape': els.append(shape(el))
        elif tag == 'DOMStaticText': els.append(text(el))
        elif tag == 'DOMSymbolInstance': els.append(inst(el))
        elif tag == 'DOMGroup':
            for sub in el.iter():
                if sub.tag == NS + 'DOMShape': els.append(shape(sub))
            print('NOTE group')
        else: print('WARN element', tag)
    return els

def timeline(tl):
    """-> {len, frames:[{label, act, els:[...with key]}]}"""
    layers = tl.find(NS + 'layers').findall(NS + 'DOMLayer')
    length = 1
    for L in layers:
        for f in L.iter(NS + 'DOMFrame'):
            length = max(length, int(f.get('index')) + int(f.get('duration', '1')))
    frames = [{'label': None, 'act': None, 'els': []} for _ in range(length)]
    for li in range(len(layers) - 1, -1, -1):   # bawah ke atas
        L = layers[li]
        if L.get('layerType') in ('guide', 'folder'): continue
        for f in L.find(NS + 'frames').findall(NS + 'DOMFrame'):
            i0 = int(f.get('index')); dur = int(f.get('duration', '1'))
            els = elements(f)
            sc = f.find(NS + 'Actionscript')
            for i in range(i0, min(length, i0 + dur)):
                if f.get('name') and i == i0: frames[i]['label'] = f.get('name')
                if sc is not None and i == i0:
                    frames[i]['act'] = (sc.find(NS + 'script').text or '').strip()[:200]
                for k, e in enumerate(els):
                    e2 = dict(e); e2['k'] = f'{li}_{i0}_{k}'
                    frames[i]['els'].append(e2)
    # label berlaku sampai label berikutnya
    cur = None
    for fr in frames:
        if fr['label']: cur = fr['label']
        fr['lab'] = cur
    return {'len': length, 'frames': frames}

doc = ET.parse(os.path.join(src_dir, 'DOMDocument.xml')).getroot()
symbols = {}; linkage = {}
for f in sorted(glob.glob(os.path.join(src_dir, 'LIBRARY', '*.xml'))):
    r = ET.parse(f).getroot()
    tl = timeline(r.find(NS + 'timeline').find(NS + 'DOMTimeline'))
    if tl['len'] != 1: print('NOTE multi-frame symbol', r.get('name'), tl['len'])
    els = tl['frames'][0]['els']
    for e in els: e.pop('k', None)
    symbols[r.get('name')] = els
    if r.get('linkageClassName'): linkage[r.get('linkageClassName')] = r.get('name')
scenes = []
for tl in doc.find(NS + 'timelines').findall(NS + 'DOMTimeline'):
    t = timeline(tl); t['name'] = tl.get('name')
    for fr in t['frames']:
        if fr['act'] and len(fr['act']) > 120: fr['act'] = '(kode utama)'
    scenes.append(t)
data = {'w': int(doc.get('width')), 'h': int(doc.get('height')), 'bg': doc.get('backgroundColor'),
        'fps': float(doc.get('frameRate', '24')), 'symbols': symbols, 'linkage': linkage, 'scenes': scenes}
js = 'window.ASET = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(out, 'w', encoding='utf-8').write(js)
print('faces', list(FACES), 'symbols', len(symbols), 'scenes', [(s['name'], s['len']) for s in scenes], 'bytes', len(js))
