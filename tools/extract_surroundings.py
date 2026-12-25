"""Build the view beyond the site boundary: terrain, land cover and buildings.

Needs numpy, tifffile, imagecodecs, pillow and shapely 2. Downloads are kept
in tmp/surroundings, so delete that folder to fetch fresh map data.

Copernicus DEM GLO-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space
GmbH 2014-2018. Buildings and land cover (c) OpenStreetMap contributors, ODbL.
"""
import json
import math
import re
import statistics
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import tifffile
from PIL import Image, ImageDraw, ImageFilter
from shapely import STRtree, get_parts
from shapely.geometry import LineString, Point, Polygon

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'tmp/surroundings'
OUT = ROOT / 'frontend/src/site/cad'
DEM = ('https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N37_00_E126_00_DEM/'
       'Copernicus_DSM_COG_10_N37_00_E126_00_DEM.tif')
METRES = 25.4 / 72 * 2.4
GROUND = 16.3  # FH of the ground level in the drawings

# Three crossings, in longitude and latitude on the map and in pixels of
# data/단지 자료/images/site-plan.jpg.
CONTROLS = [
    ((126.7061830, 37.7157606), (905, 30)),    # 심학산로 x 노을빛로
    ((126.7099750, 37.7123794), (1910, 305)),  # the corner by 219동
    ((126.7091685, 37.7110802), (1950, 635)),  # outside gate 2
]
LON, LAT = 126.7070, 37.7115
KX, KY = 111320 * math.cos(math.radians(LAT)) * 1.0011, 110996

# Extent of each square of terrain in metres, posts per side and picture size.
PATCHES = [('inner', 1200, 121, 1536), ('near', 6000, 121, 1536), ('far', 24000, 121, 1024)]


def from_plan(x, y):
    """A3 points of the drawings to metres, as in three/geometry.js."""
    return (x - 527) * METRES, (y - 435) * METRES


def from_image(u, v):
    return from_plan(303 + (u - 740) / 1.777, 263.5 + (v - 235) / 1.777)


def fit():
    """Rigid fit of east/north metres to the plan, whose z axis points down."""
    source = np.array([((lon - LON) * KX, -(lat - LAT) * KY) for (lon, lat), _ in CONTROLS])
    target = np.array([from_image(*p) for _, p in CONTROLS])
    a, b = source - source.mean(0), target - target.mean(0)
    turn = math.atan2((a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum(), (a * b).sum())
    c, s = math.cos(turn), math.sin(turn)
    matrix = np.array([[c, s], [-s, c]])  # for row vectors
    shift = target.mean(0) - source.mean(0) @ matrix
    error = np.hypot(*(source @ matrix + shift - target).T)
    print(f'plan up is azimuth {-math.degrees(turn):.1f}, residuals {error.round(1)} m')
    return matrix, shift


MATRIX, SHIFT = fit()


def project(lon, lat):
    p = np.stack([(np.asarray(lon) - LON) * KX, -(np.asarray(lat) - LAT) * KY], -1)
    return p @ MATRIX + SHIFT


def unproject(x, z):
    p = (np.stack([x, z], -1) - SHIFT) @ MATRIX.T
    return LON + p[..., 0] / KX, LAT - p[..., 1] / KY


def fetch(name, body):
    path = CACHE / f'{name}.json'
    if not path.exists():
        data = urllib.parse.urlencode({'data': f'[out:json][timeout:180];({body});out tags geom;'}).encode()
        request = urllib.request.Request('https://overpass-api.de/api/interpreter', data,
                                         {'User-Agent': 'map-extract/1.0'})
        for attempt in range(6):
            try:
                with urllib.request.urlopen(request, timeout=240) as reply:
                    raw = reply.read()
                json.loads(raw)
                path.write_bytes(raw)
                break
            except (OSError, ValueError):
                if attempt == 5:
                    raise
                time.sleep(20)
    return json.loads(path.read_text())['elements']


def rings(element):
    """Outer and inner rings of a way or a multipolygon, in plan metres."""
    if 'geometry' in element:
        lines = [('outer', element['geometry'])]
    else:
        lines = [(m.get('role') or 'outer', m['geometry']) for m in element.get('members', []) if m.get('geometry')]
    result = {'outer': [], 'inner': []}
    for role in result:
        parts = [[(p['lon'], p['lat']) for p in g] for r, g in lines if r == role]
        while parts:
            ring = parts.pop()
            grown = True
            while ring[0] != ring[-1] and grown:
                grown = False
                for i, part in enumerate(parts):
                    if part[0] == ring[-1]:
                        ring += part[1:]
                    elif part[-1] == ring[-1]:
                        ring += part[::-1][1:]
                    else:
                        continue
                    parts.pop(i)
                    grown = True
                    break
            if len(ring) > 3:
                result[role].append(project(*np.array(ring).T))
    return result


def curve(path):
    """Polylines of an SVG path that only uses M, L, H, V and Q."""
    lines, x, y = [], 0, 0
    for op, args in re.findall(r'([MLHVQ])([^MLHVQZ]*)', path):
        n = [float(v) for v in re.findall(r'-?[\d.]+', args)]
        if op == 'H':
            points = [(v, y) for v in n]
        elif op == 'V':
            points = [(x, v) for v in n]
        elif op == 'Q':
            points = []
            for a, b, u, v in zip(*[iter(n)] * 4):
                points += [((1-t)**2*x + 2*t*(1-t)*a + t*t*u, (1-t)**2*y + 2*t*(1-t)*b + t*t*v)
                           for t in np.linspace(.1, 1, 10)]
                x, y = u, v
        else:
            points = list(zip(n[::2], n[1::2]))
        if op == 'M':
            lines.append([])
        lines[-1] += points
        x, y = points[-1]
    return [np.array([from_plan(*p) for p in line]) for line in lines]


def shuffled(value, choices):
    return choices[(value * 2654435761 >> 12) % len(choices)]


def write_neighborhood(streets, planned, buildings):
    """Small, flat backdrop for the site viewer, in metres from the plan origin."""
    radius, reach = 700, 600
    bounds = Point(0, 0).buffer(radius)
    roads, blocks = [], []
    # Use one centreline per street. OSM already covers the north and east
    # sides. The plan widths include the 2 m verge drawn on each side.
    widths = {'심학산로': 31, '노을빛로': 20, '양지로': 16}
    lines = []
    for width, line, key in streets:
        if key == 890141383:
            # The unnamed street by gate 2 stops just short of 교하로 on OSM.
            line = np.vstack((from_image(1950, 1090), line))
            width = 20
        lines.append((widths.get(key, width), line))

    # Trace the missing 24 m road in site-plan.jpg. It runs straight
    # across 심학산로 by 213동 before bending around the south of the site.
    link = [(5, 0), (302, 490), (524, 824), (547, 854), (575, 881),
            (606, 904), (638, 923), (675, 935), (720, 941), (1936, 941)]
    lines.append((20, [from_image(*point) for point in link]))
    _, _, _, gate1, gate3, gate2 = planned
    lines.extend([(20, [gate1[-1], from_image(972, 941)]),
                  # The 20 m street beside the school links gate 1 to 교하로.
                  (16, [from_image(972, 941), (-81, 363)]),
                  (14, [gate2[0], from_image(1950, 635)]),
                  (14, [gate3[-1], from_image(1250, 239)])])
    for width, line in lines:
        for part in get_parts(LineString(line).intersection(bounds)):
            if part.length > 2:
                roads.append([width, np.rint(part.simplify(1).coords).astype(int).tolist()])
    for height, *path in buildings:
        if math.hypot(*path[:2]) > reach * 2:
            continue
        ring = np.reshape(path, (-1, 2)).cumsum(0) / 2
        if np.max(np.linalg.norm(ring, axis=1)) <= reach:
            blocks.append([height / 2, ring.tolist()])
    data = {'radius': radius, 'roads': roads, 'buildings': blocks}
    (OUT / 'neighborhood.json').write_text(json.dumps(data, separators=(',', ':')))


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    dem = CACHE / 'dem.tif'
    if not dem.exists():
        urllib.request.urlretrieve(DEM, dem)
    wide, middle, close = '(37.62,126.58,37.80,126.86)', '(37.66,126.64,37.76,126.79)', '(37.68,126.67,37.74,126.755)'
    tall = '(37.625,126.615,37.775,126.83)'
    houses = fetch('near', f'way["building"]{close};relation["building"]{close};')
    towers = fetch('tall', f'way["building"="apartments"]{tall};relation["building"="apartments"]{tall};'
                           f'way["building"]["building:levels"~"^[1-9][0-9]$"]{tall};')
    cover = fetch('cover', ''.join(f'{kind}["{key}"~"^({values})$"]{wide};' for kind in ('way', 'relation') for key, values in (
        ('natural', 'wood|scrub|wetland|grassland'), ('landuse', 'forest|farmland|paddy'))))
    lakes = fetch('water', 'way["natural"="water"](37.55,126.5,37.88,126.91);relation["natural"="water"](37.55,126.5,37.88,126.91);')
    town = fetch('town', f'way["landuse"~"^(residential|commercial|industrial|retail|grass|construction)$"]{middle};'
                         f'way["leisure"~"^(park|golf_course)$"]{middle};')
    roads = fetch('roads', f'way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"]{middle};'
                           f'way["highway"~"^(residential|unclassified|motorway_link|trunk_link)$"]{close};')

    source = (ROOT / 'frontend/src/site/landscape.js').read_text()
    perimeter = json.loads(re.search(r'perimeter = (\[\[.*?\]\])', source)[1])
    site = Polygon([from_plan(*p) for p in perimeter])
    # The streets around the site are not on the map yet. Take their centre
    # lines from the published site plan.
    planned = curve(re.search(r"const road = '([^']+)'", (ROOT / 'frontend/src/site/Ground.jsx').read_text())[1])

    # The elevation model includes roofs. Remove whatever is narrower than
    # some 200 m, but only next to buildings: elsewhere it would lower hills.
    raw = tifffile.imread(dem).astype(np.float32)
    top, left = int((38 - 37.875) * 3600), int(.505 * 3600)
    raw = raw[top:int((38 - 37.55) * 3600), left:int(.91 * 3600)]
    built = Image.new('L', raw.shape[::-1])
    for e in houses + towers:
        g = e.get('geometry') or [p for m in e.get('members', []) for p in m.get('geometry', [])]
        for p in g:
            built.putpixel((int((p['lon'] - 126) * 3600) - left, int((38 - p['lat']) * 3600) - top), 255)
    near_roofs = np.asarray(built.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1.5))) / 255.

    def windowed(a, size, reduce):
        pad = size // 2
        view = np.lib.stride_tricks.sliding_window_view(np.pad(a, pad, mode='edge'), (size, size))
        return reduce(view, axis=(2, 3))
    # The tidal reach of the 한강 is mapped as a coastline, not as an area.
    # The elevation model levels water, so find it as perfectly flat ground.
    level = (windowed(raw, 5, np.max) - windowed(raw, 5, np.min) < .02) & (raw < 6)
    river = windowed(level.astype(np.float32), 5, np.max)
    opened = windowed(windowed(raw, 7, np.min), 7, np.max)
    opened = windowed(opened, 5, np.mean)
    bare = raw + (np.minimum(opened, raw) - raw) * np.clip(near_roofs * 1.4, 0, 1)

    def sampled(a, x, z):
        lon, lat = unproject(np.asarray(x, float), np.asarray(z, float))
        u, v = (lon - 126) * 3600 - left - .5, (38 - lat) * 3600 - top - .5
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        s, t = u - i, v - j
        return (a[j, i]*(1-s) + a[j, i+1]*s)*(1-t) + (a[j+1, i]*(1-s) + a[j+1, i+1]*s)*t

    def elevation(x, z):
        return sampled(bare, x, z) - GROUND

    def terrain(x, z):
        h = elevation(x, z)
        # The site model brings its own ground. Grade the streets around it
        # to the level of the gates and keep the terrain below its basins.
        for k in np.ndindex(h.shape):
            if max(abs(x[k]), abs(z[k])) > 900:
                continue
            p = Point(x[k], z[k])
            d = site.exterior.distance(p) * (-1 if site.contains(p) else 1)
            t = min(1, max(0, (d - 45) / 130))
            h[k] = -9 if d < -8 else -5.7 + (h[k] + 5.7) * t * t * (3 - 2 * t)
        return h

    water = [r for e in lakes for r in [rings(e)] if r['outer']]
    random = np.random.default_rng(309)
    farmland = ['#b3ab7a', '#a1ab6b', '#bdb287', '#93a465', '#aab173', '#8fa062']
    colours = {'wood': '#56733f', 'forest': '#56733f', 'scrub': '#77894f', 'wetland': '#8d9a68', 'grassland': '#8ea164',
               'grass': '#8ba463', 'park': '#7f9d5a', 'golf_course': '#86ab5b', 'residential': '#b4b1a5',
               'commercial': '#b8b5ac', 'retail': '#b8b5ac', 'industrial': '#b5b3ad', 'construction': '#b9ab8d'}
    widths = {'motorway': 28, 'trunk': 28, 'primary': 24, 'secondary': 20, 'tertiary': 15}
    streets = [(widths.get(e['tags']['highway'], 7),
                project(*np.array([(p['lon'], p['lat']) for p in e['geometry']]).T),
                e['tags'].get('name', e['id'])) for e in roads]
    streets.sort(key=lambda item: item[0])
    result = {}
    grids = {}
    for name, extent, posts, pixels in PATCHES:
        axis = np.linspace(-extent/2, extent/2, posts)
        x, z = np.meshgrid(axis, axis)
        h = terrain(x, z)
        scale = pixels * 2 / extent

        def points(ring):
            return [tuple(p) for p in ((np.asarray(ring) + extent/2) * scale)]

        def raster(items, picture, draw, fill):
            for shape in items:
                for r in shape['outer']:
                    draw.polygon(points(r), fill=fill)
            return picture

        # Unmapped land is wooded where it is high and open where it is low.
        fine = np.linspace(-extent/2, extent/2, 256)
        high = elevation(*np.meshgrid(fine, fine))
        mask = Image.fromarray((np.clip((high - 22) / 14, 0, 1) * 255).astype(np.uint8)).resize((pixels*2,)*2, Image.BICUBIC)
        ground = Image.composite(Image.new('RGB', mask.size, '#5b7743'), Image.new('RGB', mask.size, '#a2a873'), mask)
        draw = ImageDraw.Draw(ground)
        for e in town + cover:
            t = e['tags']
            kind = t.get('natural') or t.get('leisure') or t.get('landuse')
            fill = shuffled(e['id'], farmland) if kind in ('farmland', 'paddy') else colours.get(kind)
            if not fill:
                continue
            shape = rings(e)
            for r in shape['outer']:
                draw.polygon(points(r), fill=fill)
            for r in shape['inner']:
                draw.polygon(points(r), fill='#9ea66f')
        if name != 'far':
            for w, line, _ in streets:
                draw.line(points(line), fill='#8d9092', width=max(1, round(w * scale)), joint='curve')
            for line in planned:
                draw.line(points(line), fill='#c9c5b8', width=round(30 * scale), joint='curve')
            for line in planned:
                draw.line(points(line), fill='#85888a', width=round(22 * scale), joint='curve')
                if name == 'inner':
                    draw.line(points(line), fill='#d7d5cc', width=1)
        dense = np.linspace(-extent/2, extent/2, 1024)
        flat = sampled(river, *np.meshgrid(dense, dense))
        wet = Image.fromarray((np.clip((flat - .35) / .3, 0, 1) * 255).astype(np.uint8)).resize(mask.size, Image.BICUBIC)
        paint = ImageDraw.Draw(wet)
        for shape in water:
            for r in shape['outer']:
                paint.polygon(points(r), fill=255)
            for r in shape['inner']:
                paint.polygon(points(r), fill=0)
        ground = ground.resize((pixels,)*2, Image.LANCZOS)
        wet = wet.resize((pixels,)*2, Image.LANCZOS)
        # Crowns, furrows and yards blur into a grain of a few metres.
        a = np.asarray(ground).astype(float)
        green = np.clip((a[..., 1] - a[..., 0]) / 28, 0, 1)
        grain = np.zeros((pixels, pixels))
        for cells, weight in ((pixels//24, .5), (pixels//7, .45), (pixels//2, .55)):
            n = Image.fromarray(random.normal(size=(cells, cells)).astype(np.float32)).resize((pixels,)*2, Image.BICUBIC)
            grain += weight * np.asarray(n)
        a *= 1 + grain[..., None] * (.035 + .1 * green[..., None])
        mix = np.asarray(wet)[..., None] / 255.
        a = a * (1 - mix) + np.array([116, 148, 166]) * mix
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(OUT / f'surroundings-{name}.webp', quality=72, method=6)

        post = np.asarray(wet.resize((posts, posts), Image.BOX)) > 140
        outside = np.maximum(abs(x), abs(z)) > 700
        h[post & outside] = np.minimum(h, 2.5 - GROUND)[post & outside]
        grids[name] = (extent, posts, h)
        result[name] = {'size': extent, 'posts': posts}

    # Meet the coarser patch exactly along each border.
    def sample(name, x, z):
        extent, posts, h = grids[name]
        u, v = [(np.clip(p, -extent/2, extent/2) + extent/2) / extent * (posts - 1) for p in (x, z)]
        i, j = np.minimum(np.floor(u).astype(int), posts-2), np.minimum(np.floor(v).astype(int), posts-2)
        s, t = u - i, v - j
        return (h[j, i]*(1-s) + h[j, i+1]*s)*(1-t) + (h[j+1, i]*(1-s) + h[j+1, i+1]*s)*t
    for name, outer in (('near', 'far'), ('inner', 'near')):
        extent, posts, h = grids[name]
        axis = np.linspace(-extent/2, extent/2, posts)
        x, z = np.meshgrid(axis, axis)
        t = np.clip((np.maximum(abs(x), abs(z)) / (extent/2) - .88) / .12, 0, 1)
        h += (sample(outer, x, z) - h) * t * t * (3 - 2*t)
    for name, (_, _, h) in grids.items():
        result[name]['heights'] = np.round(h * 5).astype(int).ravel().tolist()

    seen, shapes = set(), []
    for e in houses + towers:
        if (e['type'], e['id']) in seen:
            continue
        seen.add((e['type'], e['id']))
        t = e['tags']
        for r in rings(e)['outer']:
            shape = Polygon(r).buffer(0)
            if shape.geom_type != 'Polygon' or shape.is_empty or shape.intersects(site):
                continue
            away = shape.centroid.distance(Point(0, 0))
            try:
                levels = float(t.get('building:levels', ''))
            except ValueError:
                levels = None
            shapes.append((shape, away, t['building'], levels, t.get('height')))
    flats = [s for s in shapes if s[2] == 'apartments' and s[3]]
    tree = STRtree([s[0].centroid for s in flats])
    buildings, guessed = [], 0
    for shape, away, kind, levels, height in shapes:
        if shape.area < (45 if away < 2000 else 90 if away < 3500 else 220):
            continue
        storey = 2.9 if kind in ('apartments', 'residential') else 3.4
        if not levels:
            guessed += 1
            around = [flats[i][3] for i in tree.query(shape.centroid.buffer(300))] if kind == 'apartments' else []
            levels = statistics.median(around) if around else {
                'apartments': 15, 'school': 4, 'commercial': 4, 'retail': 2, 'hospital': 5, 'house': 2, 'detached': 2,
                'industrial': 2.5, 'warehouse': 2.5, 'greenhouse': 1, 'garage': 1, 'roof': 1,
            }.get(kind, 2 if shape.area < 300 else 3)
        number = re.match(r'[\d.]+', height or '')
        h = float(number[0]) if number else levels * storey + 1.2
        ring = shape.simplify(.9 if away < 2000 else 2.2).exterior.coords[:-1]
        if Polygon(ring).exterior.is_ccw:
            ring = ring[::-1]
        half = np.round(np.array(ring) * 2).astype(int)
        flat = np.concatenate([half[:1], np.diff(half, axis=0)]).ravel().tolist()
        buildings.append([round(h * 2), *flat])
    result['buildings'] = buildings
    write_neighborhood(streets, planned, buildings)
    path = OUT / 'surroundings.json'
    path.write_text(json.dumps(result, separators=(',', ':')))
    print(len(buildings), 'buildings,', guessed, 'without levels,', path.stat().st_size // 1024, 'KB')
    for name, *_ in PATCHES:
        print(name, (OUT / f'surroundings-{name}.webp').stat().st_size // 1024, 'KB',
              'heights', np.round([grids[name][2].min(), grids[name][2].max()], 1))


if __name__ == '__main__':
    main()
