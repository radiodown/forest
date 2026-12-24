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
export const grille = (a,b) => [a,b,'grille']
export const gap = (a,b) => [a,b,'gap']
export const slide = (a,b) => [a,b,'slide']
// Hinge at start/end. Positive swing points down for H, right for V.
export const door = (a,b,side,end=false) => [a,b,'door',side,end]
export const doubleDoor = (a,b,side) => [a,b,'door',side,false,undefined,true]
export const h = (axis,start,end,depth,...slots) => ({vertical:false,axis,start,end,depth,slots})
export const v = (...args) => ({...h(...args),vertical:true})

// Each perimeter vertex describes the edge to the next vertex. The last
// returns to the first. Floor fill and external walls share the same contour.
export function frame(vertices, inside, fittings=[], shafts=[]) {
  const perimeter=vertices.map(([x,y,depth,...slots],i)=>{
    const [r,b]=vertices[(i+1)%vertices.length]
    if (x!==r && y!==b) throw Error('Diagonal perimeter at '+[x,y])
    return x===r ? v(x,Math.min(y,b),Math.max(y,b),depth,...slots)
      : h(y,Math.min(x,r),Math.max(x,r),depth,...slots)
  })
  const points=vertices.map(([x,y])=>[x,y])
  return {points, runs:[...perimeter,...inside], fittings, shafts}
}

// A floor sheet may include adjacent dwellings, stair cores and other
// collinear strokes. Only use paired faces supporting this solid segment.
// Retain the surveyed junction and jamb coordinates on the type drawing.
export function buildWalls(frame,blocks=[]) {
  const solids=[], openings=[]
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
      solids.push({exterior,id:run.ids?.[interval],vertical,axis,start:a,end:b,depth:thickness,matched})
    }
    let cursor=start, interval=0
    for (const [a,b,kind,side,hingeEnd,height,paired,panels] of slots) {
      if (a<cursor || b<=a || b>end) throw Error('Invalid opening '+[axis,start,end,a,b])
      solid(cursor,a)
      openings.push({exterior,vertical,axis,start:a,end:b,depth,kind,side,hingeEnd,height,paired,
        ...(panels ? {panels} : {})})
      cursor=b
      interval++
    }
    solid(cursor,end)
  }
  // Extend corners only where another solid actually meets the endpoint.
  // An end on a window or a door never acquires a square stroke cap.
  for (const s of solids) {
    function cap(at) {
      let extra=0
      for (const other of solids) {
        if (s.vertical!==other.vertical && other.axis===at && other.start<=s.axis && other.end>=s.axis)
          extra=Math.max(extra,other.depth/2)
      }
      return extra
    }
    const start=s.start-cap(s.start), length=s.end+cap(s.end)-start
    s.box=s.vertical?[s.axis-s.depth/2,start,s.depth,length]:[start,s.axis-s.depth/2,length,s.depth]
  }
  return {solids,openings}
}
