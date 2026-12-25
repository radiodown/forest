import { insideRing, roomAt } from './movement.js'
import { usesPlanProfile } from './types.js'
import { screenLeaves } from '../plan/doors.js'

// A shared partition has two independent finishes. Intersect each room
// boundary with the real wall faces so virtual cuts in open plans stay open.
function edges(ring) {
  return ring.map(([x,z],i)=>{
    const [a,b]=ring[(i+1)%ring.length]
    const vertical=x===a
    const u=vertical?z:x, v=vertical?b:a
    return {vertical,axis:vertical?x:z,start:Math.min(u,v),end:Math.max(u,v)}
  })
}

export function isRail(plan,{exterior,axis,depth}) {
  if (plan.expanded) return false
  if (usesPlanProfile(plan.key)) return exterior && depth<=100
  return depth===85 || (depth===95 && [10180,1300,100].includes(axis))
}

export function roomFaces(plan) {
  const walls=plan.geometry.solids.flatMap(solid=>{
    const [x,z,w,d]=solid.box
    const rail=isRail(plan,solid)
    return edges([[x,z],[x+w,z],[x+w,z+d],[x,z+d]]).map(edge=>({...edge,rail}))
  })
  walls.push(...plan.shafts.flatMap(edges))
  const faces=[]
  for (const {room,rings} of plan.rooms) for (const ring of rings) {
    for (const edge of edges(ring)) {
      const {vertical,axis,start,end}=edge
      const mid=(start+end)/2
      const side=(vertical?insideRing(ring,axis+.5,mid):insideRing(ring,mid,axis+.5))?1:-1
      const spans=[]
      for (const wall of walls) {
        if (vertical!==wall.vertical || axis!==wall.axis) continue
        const a=Math.max(start,wall.start), b=Math.min(end,wall.end)
        if (b>a) spans.push({room,vertical,axis,side,start:a,end:b,rail:!!wall.rail})
      }
      // Wall caps often overlap the next run at a junction.
      for (const span of spans.sort((a,b)=>a.start-b.start)) {
        const last=faces.at(-1)
        if (last?.room===room && last.axis===axis && last.vertical===vertical &&
            last.rail===span.rail && last.side===side && last.end>=span.start && last.start<=span.end)
          Object.assign(last,{start:Math.min(last.start,span.start),end:Math.max(last.end,span.end)})
        else faces.push(span)
      }
      if (room.endsWith('현관')) {
        const other=vertical?roomAt(plan,axis-side,mid):roomAt(plan,mid,axis-side)
        if (other && !/현관|팬트리|창고/.test(other) && end-start>400)
          faces.push({...edge,room,side,threshold:true})
      }
    }
  }
  // The multimedia socket identifies the TV side. The 171/197 plans
  // without outlet data use the corresponding left penthouse wall.
  const living=plan.rooms.find(r=>r.room==='거실')
  const tv=plan.electrical?.outlets?.find(o=>o.room==='거실' && o.kind==='multimedia')
  const side=tv ? (tv.x<living.x?1:-1) : (plan.spec?.terraces||plan.key==='84B'?1:-1)
  // Glazing can divide the opposite wall into several solid runs. Do not
  // bridge openings or extend the finish into a side corridor (171-P).
  for (const direction of [side,-side]) {
    const candidates=faces.filter(f=>f.room==='거실' && f.vertical && f.side===direction &&
      !f.rail && (living.x-f.axis)*direction>0)
    const main=candidates.sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0]
    for (const f of candidates) if (Math.abs(f.axis-main.axis)<100 && f.end-f.start>350)
      f[direction===side?'art':'sofa']=true
  }
  return faces
}

// Leave the wall finish in place behind a parked slider, but keep switches
// and outlets on the exposed part of the same wall.
export function deviceFaces(plan,faces) {
  for (const o of plan.geometry.openings) {
    if (o.kind!=='screen' || o.panels!==1) continue
    const [{axis,open,span}]=screenLeaves(o)
    faces=faces.flatMap(f=>{
      const gap=(axis-f.axis)*o.side
      if (f.vertical!==o.vertical || f.side!==o.side || gap<=0 || gap>100 ||
          f.end<=open || f.start>=open+span) return [f]
      const parts=[]
      if (f.start<open) parts.push({...f,end:open})
      if (f.end>open+span) parts.push({...f,start:open+span})
      return parts
    })
  }
  return faces
}

// Rectangular insert measured from the wall into the room.
export function facing({vertical,axis,side},start,length,depth,offset=0) {
  const n=axis+side*offset-(side<0?depth:0)
  return vertical?[n,start,depth,length]:[start,n,length,depth]
}

export function cover(part,face,y,height,depth,paint,offset=0) {
  const [x,z,w,d]=facing(face,face.start,face.end-face.start,depth,offset)
  part.box(x,z,y,w,d,height,paint)
}

// A kitchen return can touch the wall along its short end, and steps
// around shafts can put portions of the same run on different axes.
export function counterFaces(plan,faces,sill) {
  const windows=sill?plan.geometry.openings.filter(o=>o.kind==='glass' && o.exterior):[]
  const runs=[]
  for (const {item,rings} of plan.fittings) {
    if (item[0]!=='counter') continue
    for (const ring of rings) for (const edge of edges(ring)) {
      const {axis,vertical}=edge
      function tile(face,top) {
        const start=Math.max(edge.start,face.start), end=Math.min(edge.end,face.end)
        if (end<=start || top<=908) return
        runs.push({...face,start,end,top})
      }
      for (const face of faces) {
        if (face.vertical===vertical && face.axis===axis && !face.threshold && !face.rail)
          tile(face,1550)
      }
      for (const o of windows) {
        if (o.vertical!==vertical || Math.abs(Math.abs(axis-o.axis)-o.depth/2)>20) continue
        const side=Math.sign(axis-o.axis)
        tile({...o,axis:o.axis+side*o.depth/2,side},sill(o)-18)
      }
    }
  }
  return runs
}

export function kitchenTiles({slice,upper},plan,faces,paint,cut,sill) {
  for (const {start,end,...face} of counterFaces(plan,faces,sill)) {
    // Cover the wall finish and the cabinet side at each end by 1 mm.
    const run={...face,start:start-1,end:end+1}
    cover(upper,run,908,run.top-908,17,paint)
    cover(slice,run,908,Math.min(cut,run.top)-908,17,paint)
  }
}

const paintedSkirt=skirt=>skirt?.[3]==='HB0180'
export const crownDrop=41

// Continue both steps of the same profile across the wall above a door.
// Tile and balcony paint have no crown. A window head can leave just 40 mm.
export function crownMolding(upper,face,ceiling,skirt,lintel=0) {
  if (!skirt || paintedSkirt(skirt) || face.rail) return
  const top=Math.max(ceiling-34,lintel)
  const bottom=Math.max(ceiling-crownDrop,lintel)
  if (top<ceiling) cover(upper,face,top,ceiling-top,22,'#f9f7f3')
  if (bottom<top) cover(upper,face,bottom,top-bottom,13,'#e8e5de')
}

// Return the start of the wall finish. Balcony paint shares the wall plane,
// so the two colours must meet without any overlapping faces.
export function skirting(base,face,skirt) {
  if (!skirt) return 0
  const flush=paintedSkirt(skirt)
  const height=65
  cover(base,face,0,height,flush?2:11,skirt)
  return flush?height:0
}

export function clad({base,upper,slice},faces,finishes,cut,ceiling) {
  for (const face of faces) {
    const {room,art,rail,threshold}=face
    if (threshold) {
      cover(base,face,2,12,115,finishes.natural)
      continue
    }
    const {wall,skirt}=finishes.room(room)
    const material=art?finishes.art:face.sofa?finishes.sofaWall:wall
    const depth=art?9:2
    const bottom=skirting(base,face,art?null:skirt)
    cover(slice,face,bottom,cut-bottom,depth,material)
    cover(upper,face,bottom,(rail?cut:ceiling)-bottom,depth,material)
    crownMolding(upper,face,ceiling,skirt)
  }
}
