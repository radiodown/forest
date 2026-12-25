"""Build stepped apartment envelopes in A5-1019 coordinates (PyMuPDF + Shapely 2)."""
from collections import Counter
from math import dist
from statistics import median

import pymupdf
from shapely import Polygon, box, get_parts, union_all
from shapely.geometry.polygon import orient

from extract_amenities import bounds, towers
from extract_site import SOURCE, save

# First floor, then (last occupied storey of this shape, representative sheet).
# L/R and T/B distinguish plans sharing an A3 page. Use the last typical
# plan of each step so roof parapets of lower wings don't extend upwards.
SHEETS = {
    201: ('2TL', (20,'2BL')),
    202: (6, (20,8), (26,11)),
    203: (17, (20,19), (28,21), (29,22)),
    204: (28, (16,30), (25,33)),
    205: (39, (15,41), (25,44), (29,47)),
    206: (53, (16,55), (23,58), (25,60)),
    207: (66, (29,69)),
    208: (75, (29,77)),
    209: (3, (19,5), (24,9), (28,12), (29,13)),
    210: (19, (25,21), (26,22), (29,25)),
    211: (31, (27,33), (28,34), (29,35)),
    212: (41, (18,43), (28,46), (29,47)),
    213: ('52L', (28,'53L'), (29,'53R')),
    214: (58, (23,60), (28,63), (29,64)),
    215: ('69L', (19,'70L'), (23,'71R'), (29,'73L')),
    216: ('76L', (24,'77L'), (29,'78R')),
    217: ('82L', (29,'83L')),
    218: ('2L', (15,'3L'), (29,'4R')),
    219: ('8L', (22,'9L'), (24,'10L')),
    220: ('13T', (20,'14T'), (23,'15B')),
    221: ('19T', (24,'20T'), (27,'21B'), (28,'22T')),
    222: ('25T', (27,'26T'), (29,'27T')),
    223: ('31T', (26,'32T'), (29,'33B')),
    224: ('37T', (21,'38T'), (26,'39B'), (28,'40B'), (29,'41T')),
    225: ('44L', (28,'45L')),
}

# Terraces that the wall lines of a sheet close off, although they are open
# to the sky: the rear terrace of the 192-P home, sheet 64 of building 214.
TERRACES = {(214, 29): (266.08, 363.37, 270.38, 368.53)}


def read_panel(document, code):
    code = str(code)
    page = document[int(code.rstrip('TBLR')) - 1]
    records = []
    for d in page.get_cdrawings():
        layer = d["layer"]
        if layer != 'A-CEN1' and not layer.endswith(('$A-CON', '$A-WIN', '$A-ELEV', '$A-WALB')):
            continue
        x, y, r, b = d["rect"]
        if ('L' in code and x > 545 or 'R' in code and x < 545
                or 'T' in code and y > 420 or 'B' in code and y < 420):
            continue
        records.append((layer, (x, y, r, b)))
    return records


def axes(records, axis):
    return sorted({round(rect[axis], 2) for name, rect in records if name == 'A-CEN1'
                   and abs(rect[axis]-rect[axis+2]) < .1
                   and rect[3-axis]-rect[1-axis] > 20})


def register(ground, panel):
    # A common grid provides the translation between the 1:300 plans.
    shift = []
    for axis in (0, 1):
        deltas = [a-b for a in axes(ground, axis) for b in axes(panel, axis)]
        peak, count = Counter(round(d*2)/2 for d in deltas).most_common(1)[0]
        assert count >= 2, (peak, count)
        shift.append(median(d for d in deltas if abs(d-peak) < .35))
    return shift


def first_offset(ground, sheet, n):
    key = f'XR_{n}_1F$0$A-CON'
    a = bounds(rect for name, rect in sheet if name == key)
    b = bounds(rect for name, rect in ground if name == key)
    assert abs((b[3]-b[1]) - (a[3]-a[1])/8) < .1
    return b[2] - a[2]/8, b[1] - a[1]/8


def elements(panel, dx, dy):
    walls, windows, lifts = [], [], []
    for layer, (x, y, r, b) in panel:
        # The 205 typical plan uses the same XR_204 reference as 204.
        if not (layer.startswith(('U_', 'XR_2')) or '_CORE_' in layer):
            continue
        if '_RF_' in layer or '_R$' in layer or '_PHR_' in layer:
            continue
        w, h = r-x, b-y
        rect = box(x/8+dx, y/8+dy, r/8+dx, b/8+dy)
        if layer.endswith('A-ELEV'):
            if min(w,h) > 12:
                lifts.append(rect)
        elif layer.endswith('A-WIN'):
            # One frame encloses the many shorter sash and glazing lines.
            if 6 < max(w,h) < 56 and 1.1 < min(w,h) < 3.2:
                windows.append(rect)
                walls.append(rect)
        elif max(w,h) > 2 and not (layer.startswith('XR_') and min(w,h) >= 8):
            # Wide closed XR polylines include lower roof parapets (e.g. 222).
            walls.append(rect)
    return walls, windows, lifts


def footprint(walls, terrace=None):
    # Close small gaps in axis-aligned wall/frame lines, remove interior detail.
    filled = union_all([box(x-.9, y-.9, r+.9, b+.9) for x,y,r,b in (w.bounds for w in walls)])
    shape = max(get_parts(filled), key=lambda p:p.area)
    shell = Polygon(shape.exterior).buffer(-.85, join_style='mitre').simplify(.26)
    if terrace:
        shell = shell.difference(box(*terrace))
    points = list(orient(shell, -1).exterior.coords[:-1])
    vertical = [abs(a[0]-b[0]) < abs(a[1]-b[1]) for a, b in zip(points, points[1:]+points[:1])]
    ring = [[round(v, 2) for v in point] for i, point in enumerate(points) if vertical[i] != vertical[i-1]]
    for a, b in zip(ring, ring[1:] + ring[:1]):
        axis = 0 if abs(b[0]-a[0]) < abs(b[1]-a[1]) else 1
        assert abs(a[axis]-b[axis]) < .6
        a[axis] = b[axis] = round((a[axis]+b[axis])/2, 2)
    assert Polygon(ring).is_valid and Polygon(ring).area > 300
    return ring


def openings(ring, windows, base):
    # Project only parallel frames on the outer skin. Offsets run from the
    # first endpoint of each edge. A fourth field marks first-floor glazing.
    result = []
    for i, (a, b) in enumerate(zip(ring, ring[1:] + ring[:1])):
        k = 0 if a[1] == b[1] else 1
        if a[1-k] != b[1-k]:
            continue
        sign = 1 if b[k] > a[k] else -1
        for win in windows:
            p = win.bounds
            if p[k+2]-p[k] < .7 or abs((p[3-k]+p[1-k])/2-a[1-k]) > .7:
                continue
            l, r = sorted((sign*(p[k]-a[k]), sign*(p[k+2]-a[k])))
            l, r = max(.04, l), min(dist(a,b)-.04, r)
            if r-l < .65:
                continue
            opening = [i, round(l, 2), round(r-l, 2)]
            if any(dist(win.centroid.coords[0], w) < .6 for w in base):
                opening.append(1)
            result.append(opening)
    return sorted(result)


def extract():
    with pymupdf.open(SOURCE) as plans:
        ground = [(d["layer"], d["rect"]) for d in plans[2].get_cdrawings()
                  if d['layer'].endswith('_1F$0$A-CON')]
    files = sorted(SOURCE.parent.glob('평면도 (건축)*'))
    result = {}
    for file, ids in zip(files, (range(201,209),range(209,218),range(218,226))):
        with pymupdf.open(file) as doc:
            for n in ids:
                first, *steps = SHEETS[n]
                ref = read_panel(doc, first)
                x, y = first_offset(ground, ref, n)
                base = [w.centroid.coords[0] for w in elements(ref, x, y)[1]]
                result[n] = []
                for top, code in reversed(steps):
                    panel = read_panel(doc, code)
                    u, v = register(ref, panel)
                    walls, windows, lifts = elements(panel, x+u/8, y+v/8)
                    ring = footprint(walls, TERRACES.get((n, top)))
                    shape = Polygon(ring)
                    assert towers[n].intersection(shape).area > .72*shape.area, (n, code)
                    above = Polygon(result[n][0]['ring']) if result[n] else Polygon()
                    cores = [[round(v, 2) for v in lift.bounds] for lift in get_parts(union_all(lifts))
                             if shape.contains(lift.centroid) and not above.contains(lift.centroid)]
                    frames = openings(ring, windows, base if code == steps[0][1] else [])
                    assert frames, (n, code)
                    result[n].insert(0, dict(top=top, ring=ring, windows=frames, lifts=cores))
                print(n, [(s['top'],len(s['windows']),len(s['lifts'])) for s in result[n]], flush=True)
    return result


if __name__ == '__main__':
    save('envelopes', extract())
