"""Match wall strokes for each occupied floor range against the unit template.
Run after extract_plans.py with PyMuPDF and Node. PDF page numbers are 1-based in output.
"""
import json
import math
import subprocess
from collections import Counter, defaultdict
from pathlib import Path
import pymupdf as pdf
from extract_plans import FLOORS, floor

CACHE = Path("tmp/pdfs/floor-cache")
CACHE.mkdir(exist_ok=True, parents=True)
STACKS = json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import { placements } from './frontend/src/complex/placements.js'; console.log(JSON.stringify(placements))"]))
SCALE = 25.4*300/72
REFS = FLOORS

# Building, first occupied floor on each subdrawing in sheet order.
# The last floor is the one before the next band (or the top floor).
BANDS = {
    201:(1,[1,2,3]), 202:(5,[1,2,3,21,22,23]), 203:(16,[1,2,3,21,22,29]),
    204:(27,[1,2,3,17,18,19]), 205:(38,[1,2,3,16,17,18,26,27,28]),
    206:(52,[1,2,3,17,18,19,24,25]), 207:(65,[1,2,3,4]), 208:(74,[1,2,3]),
    209:(2,[1,2,3,20,21,22,24,25,26,27,29]), 210:(18,[1,2,3,26,27,28,29]),
    211:(30,[1,2,3,28,29]), 212:(40,[1,2,3,19,20,21,29]), 213:(51,[1,2,3,29]),
    214:(57,[1,2,3,24,25,26,29]), 215:(68,[1,2,3,20,21,22,24,25,26]),
    216:(75,[1,2,3,25,26,27]), 217:(81,[1,2,3]), 218:(1,[1,2,3,16,17,18]),
    219:(7,[1,2,3,23,24]), 220:(12,[1,2,3,21,22,23]), 221:(18,[1,2,3,25,26,27,28]),
    222:(24,[1,2,3,28,29]), 223:(30,[1,2,3,27,28,29]),
    224:(36,[1,2,3,22,23,24,27,28,29]), 225:(43,[1,2,3]),
}

def strokes(b, index):
    saved = CACHE/f'{b}-{index}.json'
    document = floor(b)
    if not saved.exists() or saved.stat().st_mtime < Path(document.name).stat().st_mtime:
        page = document[index]
        labels = [[(x+r)/2,(y+t)/2] for x,y,r,t,s,*_ in page.get_text('words') if s=='거' and x<1050]
        lines = []
        for d in page.get_cdrawings():
            if not (.95 < d.get('width',0) < 1.1 and d.get('color')==(0,0,0)):
                continue
            for op,*pts in d['items']:
                if op=='l':
                    lines.append([pts[0],pts[1]])
                elif op in ('qu','re'):
                    rect = pdf.Quad(pts[0]).rect if op=='qu' else pdf.Rect(pts[0])
                    corners = list(map(list,[rect.tl,rect.tr,rect.br,rect.bl,rect.tl]))
                    lines.extend(zip(corners,corners[1:]))
        saved.write_text(json.dumps([labels,lines]))
    return json.loads(saved.read_text())

def sheets():
    for b,(start,levels) in BANDS.items():
        for i,level in enumerate(levels):
            side = b in (213,215,216,217,218,219,225)
            top = 220<=b<=224
            page = start + (i//2 if side or top else i if b!=201 else 0)
            labels, lines = strokes(b,page)
            if b==201:
                labels = [(x,y) for x,y in labels if (x>550)==(i==1) and (y>410)==(i==2)]
            elif side:
                labels = [(x,y) for x,y in labels if (x>550)==bool(i%2)]
            elif top:
                labels = [(x,y) for x,y in labels if (y>410)==bool(i%2)]
            stacks = sorted((s for s in STACKS if int(s['buildingId'])==b and s['firstFloor']<=level<=s['lastFloor']),key=lambda s:s['line'])
            if len(stacks)!=len(labels):
                print('COUNT',b,page,level,len(stacks),len(labels),flush=True)
                continue
            for s,label in zip(stacks,sorted(labels,key=lambda p:p[1]-p[0])):
                yield b,page,level,s,label,lines

def local(lines, origin, right, flip, width, depth, margin):
    def point(p):
        u,v = (p[0]-origin[0])*SCALE,(p[1]-origin[1])*SCALE
        if right:
            u,v = -v,u
        if flip:
            u = -u
        return round(u),round(v)
    for p,q in lines:
        a,b = sorted([point(p),point(q)])
        if (b[0] >= -margin and a[0] <= width+margin
                and max(a[1],b[1])>=-margin and min(a[1],b[1])<=depth+margin):
            yield a,b

def reference(k):
    b,index,w,h,x,y,mode = REFS[k]
    labels, lines = strokes(b,index)
    right, flip = mode=='right', mode=='flip'
    target = list(local(lines,(x,y),right,flip,w,h,260))
    living = [a for a,_ in local([(pt,pt) for pt in labels],(x,y),right,flip,w,h,0)]
    assert len(living)==1,(k,living)
    return target,living[0]

def match(target, living, lines, label, right, flip, w, h):
    lx,ly = living
    if flip:
        lx = -lx
    dx,dy = (ly,-lx) if right else (lx,ly)
    rough = list(local(lines,(label[0]-dx/SCALE,label[1]-dy/SCALE),right,flip,w,h,2600))
    # Vote for translations between corresponding wall runs. Text anchors
    # are offset by room labels moving independently of the CAD geometry.
    votes = Counter()
    for (x,y),(r,b) in target:
        if math.hypot(r-x,b-y)<350:
            continue
        for (u,v),(a,c) in rough:
            if abs(a-u-r+x)<10 and abs(c-v-b+y)<10 and abs(x-u)<2400 and abs(y-v)<2400:
                votes[round((x-u)/10)*10,round((y-v)/10)*10]+=1
    if not votes:
        return 0,[]
    (tx,ty),_ = votes.most_common(1)[0]
    aligned = [((x+tx,y+ty),(r+tx,b+ty)) for (x,y),(r,b) in rough
               if r+tx>=-320 and x+tx<=w+320 and max(y,b)+ty>=-320 and min(y,b)+ty<=h+320]
    score = sum(any(abs(x-u)<15 and abs(y-v)<15 and abs(r-a)<15 and abs(b-c)<15
                    for (u,v),(a,c) in aligned) for (x,y),(r,b) in target)
    return round(score/len(target),2),aligned

if __name__=='__main__':
    references = {k:reference(k) for k in REFS}
    result = defaultdict(dict)
    for b,page,level,s,label,lines in sheets():
        k = s['typeId'].split('-')[0]
        w,h = REFS[k][2:4]
        right,flip = s['orientation']['siteRotation']!=0,s['mirrored']
        score,aligned = match(*references[k],lines,label,right,flip,w,h)
        if score<.55:
            print(b,page+1,level,s['line'],k,score,flush=True)
        result[k].setdefault(f"{b}-{s['line']}",[]).append([level,page+1,score,aligned])
    # Keep one copy of each wall run; store only references per floor band.
    for k, stacks in result.items():
        bank = {}
        for bands in stacks.values():
            for row in bands:
                start, page, score, lines = row
                assert score >= .55
                indices = set()
                for a,b in lines:
                    points = tuple(round(z/10)*10 for z in a+b)
                    path = 'M%d %dL%d %d' % points
                    indices.add(bank.setdefault(path,len(bank)))
                row[:] = [start,page,sorted(indices)]
        data = {'paths':list(bank),'stacks':stacks}
        dest = Path('frontend/src/plan/walls')
        dest.mkdir(exist_ok=True)
        (dest/(k+'.json')).write_text(json.dumps(data,separators=(',',':'))+'\n')
