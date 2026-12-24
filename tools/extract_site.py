"""Rebuild the site viewer's vector layers from the A3 garage sheets.

Run from the repository root with Python, PyMuPDF and Shapely 2.
All layers share the PDF's point coordinates. Each path is stored in
hundredths of a point so direct comparisons between sheets stay possible.
"""
from collections import defaultdict
from math import dist
from pathlib import Path
import json
import re
import sys

import pymupdf
from shapely import MultiLineString, buffer, get_parts, union_all


SOURCE = next(Path("data/아파트 평면도").glob("지하주차장*.pdf"))
DEST = Path("frontend/src/site/cad")
WALL = {"A-CON", "A-WALB", "A-WALD", "A-WIN", "A-ELEV"}
PARKING = {
    "일반": "normal", "확장형": "wide", "평행": "parallel", "가족": "family",
    "장애인": "accessible", "전기완속": "charging", "전기이동": "electric",
}


def save(name, data):
    (DEST / (name + ".json")).write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")


def linework(items):
    for op, *pts in items:
        if op == "l":
            yield pts
        elif op == "qu":
            a, b, c, d = pts[0]
            yield [a, b, d, c, a]
        elif op == "re":
            x, y, r, b = pts[0]
            yield [(x, y), (r, y), (r, b), (x, b), (x, y)]
        elif op == "c":
            yield [pts[0], pts[-1]]


def compact(points):
    parts = []
    last = None
    for x, y in points:
        a, b = round(x * 100), round(y * 100)
        if last is None:
            parts.append(f"M{a} {b}")
        elif last != (a, b):
            u, v = last
            parts.append(f"h{a-u}" if v == b else f"v{b-v}" if a == u else f"l{a-u} {b-v}")
        last = a, b
    return "".join(parts)


def towers(page, outlines):
    # Close window and entrance gaps in the wall layer. Only large exterior
    # rings are kept. Cores and partitions are drawn separately on each floor.
    merged = union_all(buffer(get_parts(MultiLineString(outlines)), 2.1,
                              cap_style="square", join_style="mitre"))
    shapes = [part.buffer(-1.87, join_style="mitre").simplify(.28)
              for part in get_parts(merged) if part.area > 200]
    labels = {s: ((x+r)/2, (y+b)/2) for x,y,r,b,s,*_ in page.get_text("words")
              if re.fullmatch(r"2[012]\d",s) and 100 < x < 945 and 255 < y < 615}
    assert len(labels) == 25 and len(shapes) == 25, (len(labels), [s.bounds for s in shapes])
    result = {}
    for shape in shapes:
        x, y, r, b = shape.bounds
        key = min(labels, key=lambda i: (labels[i][0]-(x+r)/2)**2 + (labels[i][1]-(y+b)/2)**2)
        assert key not in result, (key, shape.bounds)
        result[key] = {
            "bounds": [round(v, 2) for v in (x, y, r, b)],
            "outline": compact(shape.exterior.coords) + "Z",
        }
    save("towers", dict(sorted(result.items())))


def storage_cells(edges):
    # A5-1001 draws each locker as four pairs of parallel frame edges.
    # The shorter U-shaped lines in the same block extend into the aisle.
    assert len(edges) % 8 == 0, "Incomplete storage frame"
    for i in range(0, len(edges), 8):
        xs, ys = zip(*(point for edge in edges[i:i+8] for point in edge))
        x, y, r, b = min(xs), min(ys), max(xs), max(ys)
        assert 1.16 < r-x < 1.21 and 1.16 < b-y < 1.21, (i, x, y, r, b)
        yield compact([(x,y), (r,y), (r,b), (x,b)]) + "Z"


def layer_data(page, floor):
    groups = defaultdict(list)
    parking_centers = defaultdict(list)
    outlines = []
    storage_edges = []
    for drawing in page.get_cdrawings():
        layer = drawing.get("layer", "")
        name = layer.split("$")[-1]
        x, y, r, b = drawing["rect"]
        if x < 110 or y < 253 or r > 943 or b > 615 or max(r-x, b-y) < .36:
            continue
        items = drawing["items"]
        if floor == "B2" and layer == "XR_B2$0$A-ETC":
            storage_edges.extend((a,b) for op,a,b in items if op == "l" and 1.16 < dist(a,b) < 1.21)
            continue
        # The four retail bays outside gate 2 appear on both A5-1010 and
        # A5-1019. The parking schedule assigns this row to the ground floor.
        gate2_row = 918 < x < r < 925 and 505 <= y < b < 519
        if floor == "G" and gate2_row and name == "A-LAND":
            kind = "wide" if items[0][0] == "qu" else "accessible"
        elif name.startswith("A-PARKING("):
            if floor == "B1" and gate2_row:
                continue
            kind = PARKING.get(name[10:-1])
        else:
            kind = None
        if kind:
            if min(r-x, b-y) < 1.95 or max(r-x, b-y) < 4.5:
                continue
            if items[0][0] == "qu":
                corners = next(linework(items))
                groups[kind].append(compact(corners) + "Z")
                if kind in ("charging", "electric"):
                    # Only the first quad is the parking bay. The drawing can
                    # also include charger hardware behind the vehicle.
                    parking_centers[kind].append([round((a+b)*50) for a,b in zip(corners[0], corners[2])])
            elif kind == "accessible" and len(items) == 2:
                groups[kind].append(compact([(x,y), (r,y), (r,b), (x,b)]) + "Z")
                parking_centers[kind].append([round((x+r)*50), round((y+b)*50)])
            continue
        if name in WALL or name in ("A-COL", "A-STR", "A-STR1"):
            paths = list(linework(items))
            if floor == "G" and re.match(r"XR_2\d\d_|U_", layer) and name in WALL:
                outlines.extend(paths)
            group = "columns" if name == "A-COL" else "stairs" if name.startswith("A-STR") else "walls"
            for path in paths:
                if len(path) == 2 and max(abs(a-b) for a,b in zip(*path)) < .28:
                    continue
                groups[group].append(compact(path))
    if floor == "G":
        towers(page, outlines)
    if floor == "B2":
        groups["storage"] = list(storage_cells(storage_edges))
    print(floor, {k:len(v) for k,v in groups.items()}, flush=True)
    data = {key: "".join(dict.fromkeys(paths)) for key, paths in groups.items()}
    data["parkingCenters"] = parking_centers
    save(floor, data)


if __name__ == "__main__":
    DEST.mkdir(parents=True, exist_ok=True)
    with pymupdf.open(SOURCE) as document:
        for index, level in enumerate(("B2", "B1", "G")):
            if len(sys.argv) == 1 or level in sys.argv:
                layer_data(document[index], level)
