"""Extract the site amenities and tower heights in A5-1019 points.

Run from the repo root after extract_site.py. Requires PyMuPDF and Shapely 2.
The landscape symbols and the locker association have no explicit schedule.
They are marked as estimates in the viewer.
"""
import json
from math import dist
from pathlib import Path
import re

import pymupdf
from shapely import Point, Polygon, box, get_parts, union_all

from extract_site import SOURCE, DEST


def ring(path):
    """Read the compact hundredths-of-a-point polylines in towers.json."""
    x = y = 0
    for op, a, b in re.findall(r"([Mlhv])(-?\d+)(?: (-?\d+))?", path):
        x += 0 if op == "v" else int(a)
        y += int(b or (a if op == "v" else 0))
        yield (x / 100, y / 100)


towers = {int(k): Polygon(list(ring(v["outline"]))).buffer(0)
          for k, v in json.loads((DEST / "towers.json").read_text()).items()}


def near(x, y):
    p = Point(x, y)
    return min(towers, key=lambda n: towers[n].distance(p))


def middle(rect):
    x, y, r, b = rect
    return round((x+r)/2, 2), round((y+b)/2, 2)


def labelled(words, expr):
    for x, y, r, b, text, *_ in words:
        match = re.fullmatch(expr, text)
        if match and 110 < x < 945 and 250 < y < 616:
            yield (*match.groups(), *middle((x, y, r, b)))


def grouped(points):
    return sorted([[near(x, y), x, y] for x, y in points], key=lambda row: (row[0],row[2],row[1]))


def numbered(words, pattern):
    return sorted([int(n), x, y] for n, x, y in labelled(words, pattern + r"#(\d+)"))


def clusters(rectangles, gap):
    parts = get_parts(union_all([box(*r).buffer(gap/2, join_style="mitre") for r in rectangles]))
    return sorted([round(a+gap/2, 2), round(b+gap/2, 2), round(c-gap/2, 2), round(d-gap/2, 2)]
                  for a, b, c, d in (p.bounds for p in parts))


def landscape(drawings):
    bins, racks = [], []
    for obj in drawings:
        if not obj["layer"].endswith("A-LAND"):
            continue
        items = obj["items"]
        if len(items) == 3 and all(op == "l" for op, *_ in items):
            # Outer three edges of the gridded canopy. Two are rotated.
            lengths = sorted(dist(a, b) for _, a, b in items)
            if all(abs(a-b) < .06 for a, b in zip(lengths, [4.86, 6.15, 6.15])):
                bins.append(middle(obj["rect"]))
        if len(items) == 5:
            x, y, r, b = obj["rect"]
            w, h = sorted((r-x, b-y))
            if abs(w-1.8) < .05 and abs(h-5.25) < .06:
                racks.append(obj["rect"])
    # Repeated pairs of identical rack details, including two without a roof outline.
    bikes = clusters(racks, .2)
    assert len(bins) == 25 and len(racks) == 2*len(bikes) == 30
    return sorted(bins), bikes


def bounds(rects):
    xs, ys, rs, bs = zip(*rects)
    return min(xs), min(ys), max(rs), max(bs)


def pilotis(ground):
    # Each 1:300 drawing shares the first-floor concrete layer with 1:2400 G.
    # 207's western nursery extends beyond the residential sheet, so register
    # all floors on the right edge. Ignore duplicate callouts beyond the tower.
    pages = [[2, 6, 17, 28, 39, 53, 66, 75], [3, 19, 31, 41, 52, 58, 69, 76, 82],
             [2, 8, 13, 19, 25, 31, 37, 44]]
    result = []
    number = 201
    for file, sheets in zip(sorted(SOURCE.parent.glob("평면도 (건축)*")), pages):
        with pymupdf.open(file) as document:
            for sheet in sheets:
                page = document[sheet-1]
                key = f"XR_{number}_1F$0$A-CON"
                a = bounds(v["rect"] for v in page.get_cdrawings() if v["layer"] == key)
                b = bounds(v["rect"] for v in ground if v["layer"] == key)
                dx, dy = b[2] - a[2]/8, b[1] - a[1]/8
                assert abs(a[3]/8 + dy - b[3]) < .1
                for x, y, r, bottom, name, *_ in page.get_text("words"):
                    if name == "필로티":
                        px, py = round(dx + (x+r)/16, 2), round(dy + (y+bottom)/16, 2)
                        if b[0] <= px <= b[2] and b[1] <= py <= b[3]:
                            result.append([number, px, py])
                number += 1
    assert {row[0] for row in result} == set(towers)
    return result


def roof_heights():
    result = {}
    with pymupdf.open(next(SOURCE.parent.glob("종횡단면도*.pdf"))) as sections:
        for page in sections:
            heights = [int(t.replace(",", "")) for t in page.get_text().split()
                       if re.fullmatch(r"[5-9]\d,\d{3}", t)]
            result[201+page.number] = max(heights)/1000
    assert result.keys() == towers.keys()
    return result


def extract(plan):
    data = {"height": roof_heights()}
    for level, page in zip(("G","B1","B2"), (plan[2],plan[1],plan[0])):
        words = page.get_text("words")
        points = {
            "door": grouped(labelled(words, "동출입구")),
            "lift": numbered(words, "ELEV"),
            "stair": numbered(words, "외부계단"),
            "inlet": numbered(words, r"휀룸\(급기\)"),
            "outlet": numbered(words, r"휀룸\(배기\)"),
        }
        assert {r[0] for r in points["door"]} == set(towers)
        if level == "G":
            drawings = page.get_cdrawings()
            points["bins"], points["racks"] = landscape(drawings)
            points["pilotis"] = pilotis(drawings)
            del drawings
        if level == "B1":
            points["electricRoom"] = grouped(labelled(words, "동전기실"))
            by_layer = {}
            for v in page.get_cdrawings():
                layer = v["layer"].split("$")[-1]
                if layer in ("A-MAIL", "A-PARKING(원동기)", "A-PARKING(조업)"):
                    by_layer.setdefault(layer, []).append(v["rect"])
            points["mail"] = grouped(middle(r) for r in clusters(by_layer["A-MAIL"], 1))
            points["moto"] = clusters(by_layer["A-PARKING(원동기)"], 1)
            points["loading"] = sorted([[round(n,2) for n in r] for r in by_layer["A-PARKING(조업)"]])
        if level == "B2":
            # First labels name the tanks. The second set names their pump rooms.
            tanks = numbered(words, "우수저류조")
            points["tank"] = sorted([n,x,y] for n,x,y in tanks
                                    if min(dist((x,y),p) for p in labelled(words,"펌프실")) > 3)
            assert [t[0] for t in points["tank"]] == [1,2,3,4,5]
        data[level] = {k:v for k,v in points.items() if v}
        print(level, {k:len(v) for k,v in points.items()}, flush=True)
    return data


if __name__ == "__main__":
    with pymupdf.open(SOURCE) as doc:
        data = extract(doc)
    (DEST / "amenities.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
