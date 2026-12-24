"""Node the illustrative surface walks in Ground.jsx. Run after extract_amenities."""
import json
import re
from math import dist

from fontTools.pens.recordingPen import RecordingPen
from fontTools.svgLib.path import parse_path
from shapely import LineString, Point, Polygon, box, get_parts, union_all, prepare

from extract_amenities import DEST, towers

# Each destination ends at a ground approach, including the stairs to the club.
stops = {
    "어린이집 1": (591,423), "어린이집 2": (829,496),
    "커뮤니티 · 선큰 계단": (479,409), "커뮤니티 · 외부 엘리베이터 6": (461,396),
    "근린생활시설 1": (455,577), "주출입구 1": (434,603),
    "주출입구 2": (931,490), "주출입구 3": (576,312),
    "어린이놀이터 1": (315,533), "어린이놀이터 2": (635,406),
    "어린이놀이터 3": (847,551), "시그니처필드": (426,417),
}
# Short, approximate links to the approaches and between disconnected paths.
links = [
    [(894,423),(883,425),(883,451),(896,454)], [(314,569),(351,569),(351,599),(434,599)],
    [(809,528),(818,528),(829,548),(847,551)], [(855,526),(847,551)],
    [(642,409),(642,377),(663,377),(693,388),(704,390)],
    [(800,390),(821,391),(823,453),(823,455),(823,487)],
    [(800,450),(800,455),(800,489),(800,530)], [(800,487),(814,487),(829,496)],
    [(800,526),(815,526)], [(865,455),(864,487),(830,487)],
    [(900,452),(896,454),(896,490),(896,526),(899,526),(901,526)],
    [(896,490),(931,490)], [(869,406),(894,423),(895,453)],
    [(653,390),(642,409),(635,406),(627,423),(636,453)], [(653,390),(693,390)],
    [(685,447),(685,455),(672,526)], [(209,451),(201,417),(201,391)],
    [(201,452),(280,452),(303,452),(344,452),(411,453),(451,453),(500,453),
     (526,453),(565,453),(603,453),(657,453),(695,453),(767,453),(817,453),(894,453)],
    [(310,569),(380,569),(393,569),(393,520),(419,518),(421,566),(434,566)],
    [(389,522),(411,518),(421,518),(436,518),(455,518),(455,538)],
    [(421,518),(420,452),(423,395)], [(436,566),(455,566),(455,538)],
    [(314,569),(332,546),(348,520),(380,519),(393,520)],
    [(565,453),(566,421),(565,390),(566,361),(568,332),(576,312)],
    [(505,453),(507,399),(509,356),(553,356),(566,361),(572,370),(632,370),(662,370)],
    [(588,369),(591,391),(591,423)], [(526,453),(505,453),(483,438),(479,409)],
    [(330,333),(344,380),(344,412),(344,452)], [(215,388),(274,387),(285,389),(303,389)],
    [(285,389),(285,452),(285,541)], [(222,380),(212,391),(201,452)],
    [(294,319),(294,354),(294,389)], [(760,388),(799,389),(856,389),(896,392)],
    [(785,455),(813,455),(814,503),(804,526),(804,545)],
    [(658,526),(691,526),(762,526),(804,526),(862,526),(899,526)],
    [(814,487),(839,487),(865,487)], [(693,390),(693,453),(693,526)],
    [(697,526),(697,583),(714,591)], [(592,453),(586,453),(586,532),(588,574)],
    [(586,532),(612,532),(626,526)], [(572,575),(588,574),(607,574)],
    [(546,530),(550,502),(550,453)], [(379,519),(336,519),(286,540)],
    [(409,568),(421,566),(434,566),(455,566)], [(434,596),(434,603)],
    [(461,470),(451,498),(455,538)], [(410,456),(409,519),(408,537)],
    [(190,451),(198,416),(206,379),(213,379)], [(206,379),(212,379)],
    [(294,319),(307,317)], [(293,350),(294,350)], [(198,451),(190,483)],
    [(282,483),(290,483),(312,480)], [(347,452),(384,454)],
    [(344,412),(364,412),(393,412),(423,395)], [(368,459),(366,452)],
    [(423,395),(461,396),(475,403),(479,409),(492,424)],
    [(426,417),(423,395)], [(591,423),(566,423)], [(588,365),(559,348)],
    [(555,345),(559,348),(581,350)], [(565,340),(576,312)],
    [(569,457),(570,527)], [(570,527),(596,528)], [(625,526),(653,526)],
    [(668,455),(695,455)], [(815,455),(824,460),(829,496)],
    [(896,477),(904,490),(931,490)], [(802,542),(830,542),(847,551)],
    [(803,562),(819,583)], [(753,524),(763,526)], [(784,454),(815,455)],
    [(852,529),(875,565)], [(701,501),(697,520)], [(546,458),(557,530)],
    [(294,443),(294,452)], [(457,324),(468,352),(481,369)],
    [(327,329),(323,350)], [(376,331),(368,352),(385,376)],
    [(315,533),(321,521),(334,524)], [(282,538),(299,539),(315,533)],
    [(661,462),(635,406),(604,405)], [(658,526),(696,520)],
    [(455,538),(470,529),(503,532),(546,530),(548,566),(530,569),(470,566)],
    [(546,530),(557,530),(561,527),(570,527)], [(596,528),(625,526)],
]


def curves():
    text = (DEST.parent / 'Ground.jsx').read_text(encoding='utf8')
    for key in ["walks", "trails"]:
        section = text.split(f"const {key} = [")[1].split("]")[0]
        for path in re.findall("'([^']+)'", section):
            pen = RecordingPen()
            parse_path(path,pen)
            for op, pts in pen.value:
                if op == 'moveTo':
                    segment = [pts[0]]
                elif op == 'lineTo':
                    segment.append(pts[0])
                elif op == 'qCurveTo':
                    a, b, c = segment[-1], *pts
                    for i in range(1, 7):
                        t = i/6
                        segment.append(tuple((1-t)**2*x+2*(1-t)*t*y+t*t*z for x,y,z in zip(a,b,c)))
                elif op == 'endPath':
                    yield LineString(segment)
                else:
                    raise ValueError(op)


def build():
    walls = union_all([*towers.values(),box(572,425,617,445),box(809,499,848,523),
                       Polygon([(458,545),(476,545),(476,585),(505,585),(505,598),(458,598)])])
    prepare(walls)
    network = union_all([*curves(), *(LineString(line) for line in links)]).difference(walls.buffer(.8))
    points, graph = [], []

    def node(pos):
        point = tuple(round(x,2) for x in pos)
        if point not in points:
            points.append(point)
            graph.append(set())
        return points.index(point)

    def connect(i,j):
        if i != j:
            graph[i].add(j)
            graph[j].add(i)

    tips = set()
    for part in get_parts(network):
        if part.length < .2:
            continue
        path = [node(pos) for pos in part.segmentize(9).coords]
        tips.update([path[0],path[-1]])
        for a,b in zip(path,path[1:]):
            connect(a,b)

    def nearest(p, choices, limit):
        for j in sorted(choices, key=lambda j:dist(p,points[j])):
            if dist(p,points[j]) > limit:
                break
            if not walls.intersects(LineString([p,points[j]])):
                return j

    indices = set(range(len(points)))
    for i in sorted(tips):
        if len(graph[i]) == 1:
            j = nearest(points[i],indices-{i}-graph[i],7)
            if j is not None:
                connect(i,j)

    def component(start):
        todo, seen = [start], set()
        while todo:
            i = todo.pop()
            if i not in seen:
                seen.add(i)
                todo.extend(graph[i])
        return seen

    main = component(nearest((426,417),indices,2))
    while indices-main:
        sub = component(min(indices-main))
        best = []
        for i in sub:
            j = nearest(points[i],main,19)
            if j is not None:
                best.append((dist(points[i],points[j]),i,j))
        if best:
            _,i,j = min(best)
            connect(i,j)
            main |= sub
        else:
            indices -= sub
    data = json.loads((DEST/'amenities.json').read_text())
    entrances = {}
    for tower, x, y in data['G']['door']:
        j = nearest((x,y),main,36)
        if j is not None:
            entrances.setdefault(tower,[]).append([x,y,j])
    assert entrances.keys() == towers.keys(), set(towers)-entrances.keys()
    assert sum(map(len,entrances.values())) == len(data['G']['door'])
    goals = {key: [x,y,nearest((x,y),main,20)] for key,(x,y) in stops.items()}
    assert all(row[2] is not None for row in goals.values()), goals
    print(len(points),'nodes,',sum(map(len,entrances.values())),'connected entrances')
    return {"points":points,"edges":[(i,j) for i in sorted(main) for j in sorted(graph[i]) if i<j],
            "doors":entrances, "stops":goals}


if __name__ == '__main__':
    (DEST/'walks.json').write_text(json.dumps(build(), ensure_ascii=False, separators=(',',':'))+'\n',encoding='utf8')
