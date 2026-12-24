"""Regenerate millimetre CAD paths using PyMuPDF. Run from project root."""
from collections import defaultdict
from pathlib import Path
from functools import lru_cache
import json
import pymupdf as pdf

DATA = Path('data')
OUTPUT = Path('frontend/src/plan/cad')
OUTPUT.mkdir(exist_ok=True, parents=True)
# (building, page index, printed width, depth, x0, y0, unit-to-sheet rotation/reflection)
# Keep these local extraction origins stable. PlanViewer registers each frame
# to the printed dimension ticks without rescaling the extracted coordinates.
FLOORS = {
    '63': (220, 13, 12990, 9100, 422.58, 198.65, 'normal'),
    '74': (207, 68, 13990, 9965, 635.91, 299.39, 'right'),
    '84A': (216, 76, 14290, 10305, 293.55, 585.05, 'flip'),
    '84B': (216, 76, 10675, 15500, 324.12, 552.65, 'normal'),
    '84C': (208, 76, 14290, 11600, 625.47, 556.43, 'normal'),
    '99': (208, 76, 15590, 10485, 477.6, 590.57, 'normal'),
    '113': (202, 7, 17900, 10865, 473.25, 565.97, 'normal'),
    '152': (211, 34, 28580, 10305, 278.61, 504.62, 'normal'),
    '171': (212, 46, 31180, 10485, 326.22, 570.11, 'normal'),
    # Include the 6255 mm terrace on the left and the deeper terrace at PH3.
    '192': (214, 63, 50205, 10865, 308.13, 578.90, 'normal'),
    '197': (210, 21, 51300, 13185, 304.56, 565.97, 'normal'),
}
# First (basic) sheet: origin x and bottom y, A3 scale denominator.
BASIC = {
    '63': (428.88,606.56,100), '74': (431.64,602.72,100),
    '84A': (410.64,609.32,100), '84C': (339.48,656.00,100),
    '99': (392.16,610.16,100), '113': (359.4,615.56,100),
    '152': (143.64,609.32,100), '192': (190.44,539.6,200),
}

@lru_cache(maxsize=1)
def floor(building):
    name = '201-208' if building <= 208 else '209-217' if building <= 217 else '218-225'
    return pdf.open(next(DATA.rglob('*'+name+'*.pdf')))

def extract(key, basic):
    building, index, width, height, x, y, mode = FLOORS[key]
    scale = 300
    if basic:
        path = next(p for p in sorted(DATA.rglob(key+'*평면도*.pdf')) if p.name.startswith(key))
        page = pdf.open(path)[0]
        x, bottom, scale = BASIC[key]
        y = bottom - height * 72 / (25.4 * scale)
        mode = 'normal'
    else:
        page = floor(building)[index]
    factor = 25.4 * scale / 72
    rotation = page.rotation_matrix

    def point(pt):
        a, b = pdf.Point(pt) * rotation
        u, v = (a-x)*factor, (b-y)*factor
        if mode == 'right':
            u, v = -v, u
        if mode == 'flip':
            u = -u
        return round(u), round(v)

    def commands(d):
        last = None
        for op, *pts in d['items']:
            if op in ('qu', 're'):
                rect = pdf.Quad(pts[0]).rect if op == 'qu' else pdf.Rect(pts[0])
                pts = [rect.tl, rect.tr, rect.br, rect.bl, rect.tl]
            start, *rest = map(point, pts)
            if last != start:
                yield 'M%d %d' % start
            yield ('C' if op == 'c' else 'L') + ' '.join('%d %d' % v for v in rest)
            last = rest[-1]
        if d.get('closePath'):
            yield 'Z'

    groups = defaultdict(list)
    strokes = page.get_cdrawings()
    tags = []
    if basic:
        for d in strokes:
            r = pdf.Rect(d['rect']) * rotation
            if d['items'][0][0] == 're' and abs(r.width-24.8)<.4 and abs(r.height-14.9)<.4:
                tags.append(r + (-.5,-.5,.5,.5))
    for d in strokes:
        color = d.get('color') or d.get('fill')
        if not color or color[0] >= .85 or color[0] != color[1]:
            continue
        u,v = point(d['rect'][:2])
        r,b = point(d['rect'][2:])
        if max(u,r)<-300 or min(u,r)>width+300 or max(v,b)<-300 or min(v,b)>height+300:
            continue
        if abs(u-r)>width or abs(v-b)>height:
            continue
        if basic:
            rect = pdf.Rect(d['rect']) * rotation
            if d['items'][0][0]=='c' and len(d['items'])==4 and abs(rect.width-14.3)<.3:
                continue
            if color[0]==0 and any(tag.contains(rect.tl) and tag.contains(rect.br) for tag in tags):
                continue
        group = 'wall' if d.get('width',0) > .9 else 'detail' if color[0] else 'line'
        if d.get('fill'):
            group = 'fill'
        groups[group].extend(commands(d))
    return {k: ''.join(v) for k,v in groups.items()}

if __name__ == '__main__':
    for key in FLOORS:
        result = {'expanded': extract(key, False)}
        if key in BASIC:
            result['basic'] = extract(key, True)
        (OUTPUT / (key+'.json')).write_text(json.dumps(result, separators=(',',':'))+'\n', encoding='utf8')
