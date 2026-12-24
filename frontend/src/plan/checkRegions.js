import assert from 'node:assert/strict'
import { alignRooms, panelDepth, serviceOverlay } from './floorRegions.js'

// Independent scanline check of the exported SVG contours. A comparison of
// bounding boxes would reject perfectly valid interlocking L-shaped rooms.
export function spans(rings,y) {
  const edges=[]
  for (const points of rings) {
    for (let i=0;i<points.length;i++) {
      const [x,a]=points[i], [,b]=points[(i+1)%points.length]
      if ((a>y)!==(b>y)) edges.push(x)
    }
  }
  edges.sort((a,b)=>a-b)
  const ranges=[]
  for (let i=0;i<edges.length;i+=2) ranges.push([edges[i],edges[i+1]])
  return ranges
}

function inside(r,x,y) {
  return spans(r.rings,y).some(([a,b])=>x>=a&&x<b)
}

// Every millimetre of a tiled contour must touch a real face or threshold.
// The two open foyers have an inferred finish transition to the corridor.
function checkTileEdges(plan,boxes) {
  for (const room of plan.rooms.filter(r=>r.tiled)) for (const ring of room.rings) {
    for (let i=0;i<ring.length;i++) {
      const [x,y]=ring[i], [a,b]=ring[(i+1)%ring.length]
      const vertical=x===a, axis=vertical?x:y
      let cursor=vertical?Math.min(y,b):Math.min(x,a)
      const end=vertical?Math.max(y,b):Math.max(x,a)
      const contacts=boxes.filter(([l,t,w,h])=>vertical?x===l||x===l+w:y===t||y===t+h)
        .map(([l,t,w,h])=>vertical?[t,t+h]:[l,l+w])
      for (const o of plan.geometry.openings) {
        if (o.vertical===vertical && o.axis===axis) contacts.push([o.start,o.end])
      }
      if (room.room==='현관') {
        if (plan.key==='84B' && vertical && x===3910) contacts.push([5210,6520])
        if (plan.key==='171' && !vertical && y===5250) contacts.push([9600,10900])
      }
      for (const [lo,hi] of contacts.sort(([a],[b])=>a-b)) {
        if (lo<=cursor) cursor=Math.max(cursor,hi)
      }
      assert.ok(cursor>=end,room.room+' 바닥 끝이 벽에서 떨어짐 '+[axis,cursor,end])
    }
  }
}

// Check totals independently of the partition cell arithmetic. Use the
// actual rectangular SVG clip limits, split at every room boundary.
function checkAreas(plan) {
  const {indoor,remaining,added,total,service}=plan.floorAreas
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,plan.key+' 면적 불일치 '+[a,b])
  const sum=rooms=>rooms.reduce((s,r)=>s+r.area,0)
  const kept=plan.rooms.filter(r=>/발코니|실외기실|다용도실/.test(r.room))
  const inside=plan.rooms.filter(r=>!kept.includes(r))
  close(remaining,sum(kept))
  close(indoor,sum(inside))
  close(total,sum(plan.rooms))
  close(service,remaining+added)
  const {limitsPath}=serviceOverlay(plan)
  const limits=limitsPath?.split('M').slice(1).map(d=>d.match(/-?[\d.]+/g).slice(0,4).map(Number))??[]
  let blue=0
  for (const [i,[l,t,r,b]] of limits.entries()) {
    for (const [x,y,a,c] of limits.slice(i+1))
      assert.ok(x>=r||a<=l||y>=b||c<=t,'서비스 구역 중복')
    for (const {rings} of inside) {
      const cuts=[t,b,...rings.flat().map(p=>p[1]).filter(y=>y>t&&y<b)].sort((a,b)=>a-b)
      for (let j=1;j<cuts.length;j++) {
        const h=cuts[j]-cuts[j-1]
        for (const [x,a] of spans(rings,cuts[j]-h/2))
          blue+=h*Math.max(0,Math.min(a,r)-Math.max(x,l))
      }
    }
  }
  close(blue/1e6,added)
  const empty=alignRooms({...plan,frame:{...plan.frame,fittings:[]}},plan.geometry)
  assert.deepEqual(empty.floorAreas,plan.floorAreas)
  assert.deepEqual(empty.rooms.map(r=>r.path),plan.rooms.map(r=>r.path))
}

export function checkRegions(plan) {
  checkAreas(plan)
  const {rooms,geometry:{solids,openings}}=plan
  const boxes=[...solids.map(s=>s.box),...plan.frame.shafts]
  for (const o of openings) {
    if (o.kind==='gap'||o.kind==='door') continue
    const d=panelDepth(o),a=o.axis-d/2,w=o.end-o.start
    boxes.push(o.vertical?[a,o.start,d,w]:[o.start,a,w,d])
  }
  checkTileEdges(plan,boxes)
  const levels=new Set(boxes.flatMap(([,y,,h])=>[y,y+h]))
  for (const r of rooms) {
    assert.ok(inside(r,r.x,r.y),r.room+' 이름 위치')
    let twiceArea=0
    for (const points of r.rings) for (let i=0;i<points.length;i++) {
      const [x,y]=points[i], [a,b]=points[(i+1)%points.length]
      levels.add(y)
      assert.ok(x===a || y===b)
      twiceArea+=x*b-y*a
    }
    assert.ok(Math.abs(twiceArea/2e6-r.area)<1e-8,r.room+' 바닥과 면적표')
  }
  const sorted=[...levels].sort((a,b)=>a-b)
  for (let i=1;i<sorted.length;i++) {
    const y=(sorted[i]+sorted[i-1])/2
    const obstacles=boxes.filter(([,t,,h])=>y>t && y<t+h)
    const interior=spans([plan.frame.points],y)
    const intervals=[]
    for (const r of rooms) for (const [a,b] of spans(r.rings,y)) {
      assert.ok(interior.some(([l,h])=>a>=l&&b<=h),r.room+' 외곽 침범')
      assert.ok(!obstacles.some(([x,,w])=>x<b&&x+w>a),r.room+' 벽체·창틀·설비실 침범')
      intervals.push([a,b,r.room])
    }
    intervals.sort(([a],[b])=>a-b)
    for (let j=1;j<intervals.length;j++) {
      assert.ok(intervals[j-1][1]<=intervals[j][0],intervals[j-1][2]+' / '+intervals[j][2])
    }
  }
  for (const {item:[kind,x,y,w,h]} of plan.fittings) {
    const bath=['bath','shower'].includes(kind)
    if (!bath && !['wc','basin','washer'].includes(kind)) continue
    const laundry=plan.key==='84B' && !plan.expanded?'발코니 2':'다용도실'
    const type=kind==='washer'?laundry:'욕실'
    const angle=(w??0)*Math.PI/180
    const cx=bath?x+w/2:kind==='wc'?x+300*Math.cos(angle):x
    const cy=bath?y+h/2:kind==='wc'?y+300*Math.sin(angle):y
    assert.ok(rooms.some(r=>r.room.startsWith(type) && r.tiled && inside(r,cx,cy)),[type,kind,x,y].join(' '))
  }
}
