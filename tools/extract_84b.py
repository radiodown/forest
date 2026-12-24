"""Regenerate the 216-84B linework with Python + PyMuPDF from the project root."""
from collections import defaultdict
from pathlib import Path

import pymupdf


source = next(Path("data").rglob("*209-217*.pdf"))
output = Path("frontend/public/216-84b.svg")
pdf = pymupdf.open(source)
floor = pdf[76]
assert "216동 지상3~24층" in floor.get_text() and "A2-1603" in floor.get_text()

# Use the printed dimension axes, not the drawing's paper margins or pixel count.
left, top, right, bottom = 324.12, 552.65, 424.98, 699.11
sx, sy = 10675 / (right - left), 15500 / (bottom - top)
outline = "M3550 -125H8355V5270H10675V10885H8760V15500H-290V6490H1620V6365H565V5255H1620V1495H3550Z"
region = pymupdf.Rect(321, 551, 426, 700)


def mm(point):
    return f"{round((point.x-left)*sx)} {round((point.y-top)*sy)}"


def path_commands(drawing):
    last = None
    for op, *points in drawing["items"]:
        if op in ("qu", "re"):
            box = points[0]
            points = [box.ul, box.ur, box.lr, box.ll, box.ul]
        elif op not in ("l", "c"):
            raise ValueError(op)
        if last != points[0]:
            yield "M" + mm(points[0])
        yield ("C" if op == "c" else "L") + " ".join(map(mm, points[1:]))
        last = points[-1]
    if drawing["closePath"]:
        yield "Z"


# Group CAD strokes by weight. Exclude neighbouring units and common areas.
paths = defaultdict(list)
for drawing in floor.get_drawings():
    if not region.intersects(drawing["rect"] + (-0.1, -0.1, 0.1, 0.1)):
        continue
    if drawing["color"][0] == 1:
        continue
    stroke = "#7b848a" if drawing["color"][0] else "#1e2830"
    fill = stroke if drawing["fill"] else "none"
    weight = round(drawing["width"] * sx)
    paths[stroke, fill, weight].extend(path_commands(drawing))

with output.open("w", encoding="utf-8", newline="\n") as svg:
    print('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-350 -200 11100 15800">', file=svg)
    print(f'<clipPath id="unit"><path d="{outline}"/></clipPath>', file=svg)
    print(f'<path fill="white" stroke="#a6afb4" stroke-width="38" d="{outline}"/>', file=svg)
    print('<g clip-path="url(#unit)" stroke-linejoin="round">', file=svg)
    for (stroke, fill, weight), commands in paths.items():
        print(f'<path stroke="{stroke}" fill="{fill}" stroke-width="{weight}" d="', file=svg)
        for n in range(0, len(commands), 100):
            print("".join(commands[n:n+100]), file=svg)
        print('"/>', file=svg)
    print('</g></svg>', file=svg)
