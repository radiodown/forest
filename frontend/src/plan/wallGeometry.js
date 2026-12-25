// All positions are millimetres in the unreflected unit frame. Apertures
// are intervals along a host wall, including when its outline runs backwards.
// Casework limits reach the supporting wall axes. The partition grid trims
// these to the inner faces on the selected floor, keeping aisle edges fixed.
// All runs of one fitting share a switch. The front faces the usable aisle.
export const storage=(id,l,t,r,b,front)=>['storage',l,t,r-l,b-t,id,front]
export const counter=(l,t,r,b,mount='wall',front)=>['counter',l,t,r-l,b-t,mount,front]
// The dashed segment is open below the bridge cabinet. The last two
// coordinates are the limits of that opening along the face of the unit.
export const fridgeBay=(l,t,r,b,from,to,front)=>['fridge',l,t,r-l,b-t,from,to,front]
export const glass = (a,b,height) => [a,b,'glass',undefined,undefined,height]
export const grille = (a,b,height) => [a,b,'grille',undefined,undefined,height]
export const gap = (a,b) => [a,b,'gap']
export const slide = (a,b) => [a,b,'slide']
// Hinge at start/end. Positive swing points down for H, right for V.
export const door = (a,b,side,end=false,details) => [a,b,'door',side,end,undefined,details]
export const doubleDoor = (a,b,side) => door(a,b,side,false,{paired:true})
// Keep the surveyed panel footprint independent of how the leaves move.
export const storageDoor = (a,b,side) => door(a,b,side,false,{paired:true,threshold:72})
export const serviceDoor = (a,b,side,end=false) => door(a,b,side,end,{threshold:72})
export const cabinet = (a,b) => [a,b,'cabinet']
export const h = (axis,start,end,depth,...slots) => ({vertical:false,axis,start,end,depth,slots})
export const v = (...args) => ({...h(...args),vertical:true})

// Surveyed room face on one side of an axis, in unreflected mm.
// The interval can end at a partition partway along a structural wall.
export const xFace = (axis,start,end,x) => ({vertical:true,axis,start,end,face:x})
export const yFace = (axis,start,end,y) => ({vertical:false,axis,start,end,face:y})

// Use the same local position in the drawing and 3D, before mirroring or splitting paired leaves.
export function openingCenter({vertical,axis,start,end}) {
  const mid=(start+end)/2
  return vertical ? [axis,mid] : [mid,axis]
}

// Both leaves swing from their own jamb to the same side of the wall.
export function swingLeaves(o) {
  if (!o.paired) return [o]
  const mid=(o.start+o.end)/2
  return [{...o,paired:false,end:mid},{...o,paired:false,start:mid,hingeEnd:true}]
}

// Each perimeter vertex describes the edge to the next vertex. The last
// returns to the first. Floor fill and external walls share the same contour.
export function frame(vertices, inside, fittings=[], shafts=[], finishes=[]) {
  const perimeter=vertices.map(([x,y,depth,...slots],i)=>{
    const [r,b]=vertices[(i+1)%vertices.length]
    if (x!==r && y!==b) throw Error('Diagonal perimeter at '+[x,y])
    return x===r ? v(x,Math.min(y,b),Math.max(y,b),depth,...slots)
      : h(y,Math.min(x,r),Math.max(x,r),depth,...slots)
  })
  const points=vertices.map(([x,y])=>[x,y])
  return {points, runs:[...perimeter,...inside], fittings, shafts, finishes}
}

// A floor sheet may include adjacent dwellings, stair cores and other
// collinear strokes. Only use paired faces supporting this solid segment.
// Retain the surveyed junction and jamb coordinates on the type drawing.
export function buildWalls(frame,blocks=[]) {
  const cores=[], openings=[]
  for (const [index,run] of frame.runs.entries()) {
    const exterior=index<frame.points.length
    const {vertical,axis,start,end,depth,slots}=run
    function solid(a,b) {
      if (a===b) return
      let thickness=depth, matched=false, best=-Infinity
      // The sheet pairs identify structural thicknesses up to 265 mm.
      // A wider run already includes its lining up to the interior datum.
      if (depth>=160 && depth<=265) for (const [x,y,w,height] of blocks) {
        const [lo,hi,centre,d]=vertical?[y,y+height,x+w/2,w]:[x,x+w,y+height/2,height]
        const overlap=Math.min(hi,b)-Math.max(lo,a)
        const delta=Math.abs(centre-axis)
        if (d>265 || delta>85 || overlap<Math.min((b-a)*.65,500)) continue
        const score=overlap-4*delta-Math.abs(depth-d)
        if (score>best) {
          best=score
          thickness=d
          matched=true
        }
      }
      const finish=frame.finishes?.find(f=>f.vertical===vertical && f.axis===axis &&
        f.start<b && a<f.end)
      cores.push({exterior,id:run.ids?.[interval],vertical,axis,start:a,end:b,depth:thickness,matched,finish})
    }
    let cursor=start, interval=0
    for (const [a,b,kind,side,hingeEnd,height,details] of slots) {
      if (a<cursor || b<=a || b>end) throw Error('Invalid opening '+[axis,start,end,a,b])
      solid(cursor,a)
      // An inset window has its own centre and floor footprint. Its host
      // wall still uses the structural axis for floor-specific matching.
      openings.push({exterior,vertical,axis,start:a,end:b,depth,kind,side,hingeEnd,height,
        ...(kind==='glass' && run.glazing),...details})
      cursor=b
      interval++
    }
    solid(cursor,end)
  }
  // Extend corners only where another solid actually meets the endpoint.
  // An end on a window or a door never acquires a square stroke cap.
  const solids=[]
  for (const {finish,...s} of cores) {
    function cap(at,atStart) {
      let extra=0
      for (const other of cores) {
        if (s.vertical===other.vertical || other.axis!==at || other.start>s.axis || other.end<s.axis) continue
        // A junction stops at the core or an inset face. A lining on
        // the far side must not extend the cap into the adjoining room.
        const f=other.finish
        let reach=other.depth/2
        if (f && f.start<=s.axis && s.axis<=f.end && (f.face<at)===atStart)
          reach=Math.min(reach,Math.abs(f.face-at))
        extra=Math.max(extra,reach)
      }
      return extra
    }
    const start=s.start-cap(s.start,true), end=s.end+cap(s.end,false)
    const low=s.axis-s.depth/2, high=s.axis+s.depth/2
    function add(a,b,l=low,r=high) {
      if (a>=b) return
      const box=s.vertical?[l,a,r-l,b-a]:[a,l,b-a,r-l]
      solids.push({...s,start:Math.max(a,s.start),end:Math.min(b,s.end),box})
    }
    // Keep the measured depth, jambs and opposite face. Only the footprint
    // inside the surveyed interval changes for the floor, drawing and 3D.
    if (!finish) add(start,end)
    else {
      const {face}=finish
      // Finish through the junction when the interval reaches a run end.
      const a=finish.start<=s.start ? start : finish.start
      const b=finish.end>=s.end ? end : finish.end
      add(start,a)
      add(a,b,face<s.axis?face:low,face>s.axis?face:high)
      add(b,end)
    }
  }
  return {solids,openings}
}
