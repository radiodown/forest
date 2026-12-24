"""Associate A5-1019 fixture labels with physical outlines. Run after extract_amenities.py."""
import json
import re
from collections import defaultdict
from math import dist
import pymupdf
from shapely import MultiPoint, concave_hull
from extract_site import SOURCE, DEST, save
from extract_amenities import middle


def fixtures(objects, labels):
    vents, shelters, elevators = [], [], []
    for obj in objects:
        layer = obj["layer"]
        rect = tuple(round(t, 2) for t in obj["rect"])
        x, y, r, b = rect
        if layer.endswith("지상1F$0$A-CEN1") and min(r-x,b-y)>1 and 12 < (r-x)*(b-y) < 52:
            vents.append(rect)
        if layer.endswith("A-ELEV") and 1.5 < min(r-x,b-y) and max(r-x,b-y)<3:
            elevators.append(rect)
        if layer.endswith("A-LAND") and len(obj["items"])==3:
            if not all(op == "l" for op,*_ in obj["items"]):
                continue
            sizes = sorted(dist(a,b) for _,a,b in obj["items"])
            if all(abs(a-b)<.06 for a,b in zip(sizes,[4.86,6.15,6.15])):
                points = [list(a) for _,a,_ in obj["items"]]+[list(obj["items"][-1][-1])]
                shelters.append((middle(rect), [[round(v,2) for v in p] for p in points]))

    result = {}
    for kind in ("inlet","outlet"):
        matched = defaultdict(list)
        for i,x,y in labels[kind]:
            rect = min(vents,key=lambda r: dist(middle(r),(x,y)))
            assert dist(middle(rect),(x,y))<12
            matched[rect].append((i,x,y))
        parts = {}
        for rect,items in matched.items():
            x,y,r,b = rect
            if len(items)==1:
                parts[items[0][0]] = rect
                continue
            # A common duct housing may carry two separate numbers.
            assert len(items)==2
            axis = 0 if r-x>b-y else 1
            for k,(i,*_) in enumerate(sorted(items,key=lambda v:v[axis+1])):
                part = list(rect)
                part[axis+(0 if k else 2)] = middle(rect)[axis]
                parts[i] = part
        result[kind]=[parts[n] for n,_,_ in labels[kind]]
    assert len(shelters)==len(labels["bins"])==25
    result["bins"]=[ring for _,ring in sorted(shelters)]
    assert all(dist(c,p)<.05 for (c,_),p in zip(sorted(shelters),labels["bins"]))
    result["lift"]=[]
    for _,x,y in labels["lift"]:
        nearby = [r for r in elevators if dist(middle(r),(x,y))<8]
        result["lift"].append(middle(max(nearby,key=lambda r:(r[2]-r[0])*(r[3]-r[1]))))
    return result


def basement_plate(floor):
    """Approximate the deck edge from this floor's outermost CAD strokes."""
    points = set()
    layers = json.loads((DEST / f"{floor}.json").read_text())
    for name, path in layers.items():
        if name in ("parkingCenters", "stairs"):
            continue
        for op, a, b in re.findall(r"([Mlhv])(-?\d+)(?: (-?\d+))?", path):
            if op == "M":
                x, z = int(a), int(b)
            elif op == "v":
                z += int(a)
            else:
                x += int(a)
                if b:
                    z += int(b)
            points.add((x / 100, z / 100))
    # Close interrupted edges at the vehicle entrances, retaining the large
    # setbacks of the three open B1 courts. No bay is placed from this hull.
    outline = concave_hull(MultiPoint(sorted(points)), ratio=.045)
    edge = outline.buffer(.46, join_style=2).simplify(.26)
    assert edge.geom_type == "Polygon" and edge.is_valid
    return [[round(x, 2), round(z, 2)] for x, z in list(edge.exterior.coords)[:-1]]


if __name__ == "__main__":
    points = json.loads((DEST / "amenities.json").read_text())["G"]
    with pymupdf.open(SOURCE) as doc:
        data = fixtures(doc[2].get_cdrawings(), points)
    ground = json.loads((DEST / "G.json").read_text())
    data["outdoor"] = {k:ground[k] for k in ("wide", "accessible")}
    for floor in ("B1", "B2"):
        data[floor] = basement_plate(floor)
    print({k:len(v) for k,v in data.items()})
    save("fixtures",data)
