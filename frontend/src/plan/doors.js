import { roomAt } from './pointInRoom.js'

// Where a continuous lining projects past a swing door's nominal jamb,
// extend the casing and lintel to it. The leaf and its pivot stay on axis.
export function jambBounds(frame,{vertical,axis,start,end,depth,kind}) {
  let low=axis-depth/2, high=axis+depth/2
  if (kind==='door') for (const f of frame.finishes) {
    if (f.vertical!==vertical || f.axis!==axis || f.start>=start || f.end<=end) continue
    low=Math.min(low,f.face)
    high=Math.max(high,f.face)
  }
  return [low,high]
}

// The rooms on either side of an opening, with the wall face towards each.
export function openingSides(plan,o) {
  const mid=(o.start+o.end)/2
  const [low,high]=jambBounds(plan.frame,o)
  return [[-1,low],[1,high]].flatMap(([sign,face])=>{
    const room=o.vertical?roomAt(plan,face+sign*3,mid):roomAt(plan,mid,face+sign*3)
    return room?[{room,sign,face}]:[]
  })
}

// Both drawings use the same track centres and leading edges (plan mm).
// A single leaf slides along the adjacent wall. Two- and three-track
// leaves overlap at their meeting stiles and stack inside the opening.
export function screenLeaves({start,end,axis,depth,side,panels,direction,returnDepth=0}) {
  const width=end-start
  if (panels===1) {
    const closed=start-8
    return [{axis:axis+side*(depth/2+returnDepth+48),span:width+16,
      closed,open:closed+direction*(width-28)}]
  }
  const inset=12, overlap=24
  const pitch=(width-2*inset-overlap)/panels
  const open=start+inset+(direction>0?panels-1:0)*pitch
  return Array.from({length:panels},(_,i)=>({
    axis:axis+(i-(panels-1)/2)*32,span:pitch+overlap,closed:start+inset+i*pitch,open,
  }))
}

// Parallel tracks share one head across the entire opening.
export function screenTrack(leaves) {
  const first=leaves[0],last=leaves.at(-1)
  const start=Math.min(first.closed,first.open)
  return {start,length:Math.max(last.closed,last.open)+last.span-start}
}

// Storage and service spaces are kept shut in daily use: pantries, equipment
// rooms, and the utility room or balcony off the kitchen.
export function startsClosed(rooms) {
  return rooms.some(r=>/팬트리|실외기실|다용도실/.test(r)) ||
    (rooms.some(r=>r.includes('발코니')) && rooms.some(r=>/주방|조리대/.test(r)))
}

// Only the doors that were moved from their default are stored.
export function doorClosed(rooms,id,toggled) {
  return startsClosed(rooms)!==(toggled?.has(id)??false)
}
