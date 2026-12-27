import { roomAt } from '../plan/pointInRoom.js'
import { catalog } from './catalog.js'

// Where furniture fits. Everything is in mm in the axes of the plan. A box
// is [x, z, width, depth]; a turn of 0 faces the bottom edge of the plan and
// 90 its right side.
const rad=Math.PI/180
export const passage=600
// Things may touch. Less than this does not count as overlapping.
const slack=6

export const aligned=turn=>Math.abs(((turn%90)+90)%90)<.01
export const normal=turn=>((Math.round(turn*10)/10)%360+360)%360

// The space on the floor. A lamp only takes the space of its foot.
export function footprint({product}) {
  const {size:[w,d],foot,round}=catalog[product]
  return {w:foot ?? w,d:foot ?? d,round:!!(round || foot)}
}
const kind=item=>catalog[item.product]
// From a point of the piece, to its right and its front, to the plan.
const placer=({x,z,turn=0})=>{
  const c=Math.cos(turn*rad), s=Math.sin(turn*rad)
  return ([u,v])=>[x+u*c+v*s,z-u*s+v*c]
}
export function corners(item,grow=0) {
  const {w,d,round}=footprint(item)
  const [a,b]=[w/2+grow,d/2+grow]
  const outline=round ? Array.from({length:16},(_,i)=>{
    // Around the circle, not inside of it.
    const angle=(i+.5)/16*Math.PI*2, r=a/Math.cos(Math.PI/16)
    return [r*Math.cos(angle),r*Math.sin(angle)]
  }) : [[-a,-b],[a,-b],[a,b],[-a,b]]
  return outline.map(placer(item))
}
// A sofa with a chaise covers two boxes, the second in front of the first. In
// a mirrored home its shape is swapped, see furnish.js.
function boxesOf(item,mirrored,grow=0) {
  const swap=!!mirrored!==!!item.flip
  return kind(item).parts.map(([x,z,w,d])=>[(swap ? -x-w : x)-grow,z-grow,w+2*grow,d+2*grow])
}
// Convex outlines that together cover the piece, and one around all of it.
export const outlines=(item,mirrored,grow=0)=>kind(item).parts
  ? boxesOf(item,mirrored,grow).map(box=>boxCorners(box).map(placer(item))) : [corners(item,grow)]
export function silhouette(item,mirrored,grow=0) {
  if (!kind(item).parts) return corners(item,grow)
  const [[x,z,w,d],[u,v,p,q]]=boxesOf(item,mirrored,grow), z1=z+d, v1=v+q
  return [[x,z],[x+w,z],[x+w,z1],[u+p,z1],[u+p,v1],[u,v1],[u,z1],[x,z1]].map(placer(item))
}
export function bounds(item) {
  const {round,w}=footprint(item)
  if (round) return [item.x-w/2,item.z-w/2,w,w]
  return boxAround(corners(item))
}
function boxAround(points) {
  const xs=points.map(p=>p[0]), zs=points.map(p=>p[1])
  const [x,z]=[Math.min(...xs),Math.min(...zs)]
  return [x,z,Math.max(...xs)-x,Math.max(...zs)-z]
}
// What a neighbour can stand against.
const sides=(item,mirrored)=>kind(item).parts ? outlines(item,mirrored).map(boxAround) : [bounds(item)]
// The part of a chair that is higher than a table: a strip along its back.
function backOf(item) {
  const {w,d}=footprint(item)
  return [[-w/2,-d/2],[w/2,-d/2],[w/2,kind(item).tuck-d/2],[-w/2,kind(item).tuck-d/2]].map(placer(item))
}
// The room of a piece. What hangs is so thin that it could be in the wall.
const infront=(item,right=0)=>placer(item)([right,kind(item).hung ? 150 : 0])
export const roomOf=(plan,item)=>roomAt(plan,...infront(item))
const boxCorners=([x,z,w,d])=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]

// How far two convex outlines reach into each other, or 0.
export function overlap(a,b) {
  let least=Infinity
  for (const shape of [a,b]) for (let i=0;i<shape.length;i++) {
    const [x0,z0]=shape[i], [x1,z1]=shape[(i+1)%shape.length], n=Math.hypot(x1-x0,z1-z0)
    if (n<1) continue
    const [u,v]=[(z1-z0)/n,(x0-x1)/n]
    const range=points=>{ const q=points.map(([x,z])=>x*u+z*v); return [Math.min(...q),Math.max(...q)] }
    const [lowA,highA]=range(a), [lowB,highB]=range(b)
    least=Math.min(least,highA-lowB,highB-lowA)
    if (least<=0) return 0
  }
  return least
}

// Everything that stands in the home before it is furnished: the walls, the
// built-in furniture, the space that each door needs to swing, the closed
// doors, and the sheets of glass, as [x, y, z, width, height, depth].
export function surroundings(model,mirrored=false) {
  const boxes=[], doors=[], shut=[], panes=[]
  for (const {name,userData,visible} of model.root.children) {
    if (!visible || !name || name.startsWith('decor/')) continue
    for (const box of userData.obstacles ?? []) boxes.push(box)
    for (const {box} of userData.panes ?? []) panes.push(box)
  }
  for (const door of model.doors) {
    const leaves=[door.open,door.closed].map(leaf=>leaf.userData.obstacles)
    // One leaf at a time. A sliding door stays within its track.
    leaves[0].forEach((open,i)=>{
      const closed=leaves[1][i]
      if (!closed || door.screen) return void boxes.push(open)
      const x=Math.min(open[0],closed[0]), z=Math.min(open[1],closed[1])
      doors.push([x,z,Math.max(open[0]+open[2],closed[0]+closed[2])-x,Math.max(open[1]+open[3],closed[1]+closed[3])-z])
      shut.push(closed)
    })
  }
  return {boxes,doors,shut,panes,mirrored}
}

const under=(chair,table)=>!!kind(chair).tuck && ['table','desk'].includes(kind(table).group) && !kind(table).tuck && kind(table).size[2]>600
const hangs=item=>!!kind(item).hung
// Whether one is as high as the other somewhere.
function level(a,b) {
  const [low,high]=[a.y ?? 0,b.y ?? 0]
  return low+kind(a).size[2]>high+slack && high+kind(b).size[2]>low+slack
}
// A chair may stand under a table, a bench under a television on the wall,
// and anything on a rug.
export const mayShare=(a,b)=>!!(kind(a).flat || kind(b).flat || (hangs(a) || hangs(b) ? !level(a,b) : a.y>0 || b.y>0 || under(a,b) || under(b,a)))
// The others that a piece could bump into.
const rivals=(item,others)=>others.filter(o=>o.id!==item.id && !kind(o).flat && !mayShare(item,o))
const meet=(a,b)=>a.some(p=>b.some(q=>overlap(p,q)>slack))
function collide(a,b,mirrored) {
  if (kind(a).flat || kind(b).flat) return false
  if (hangs(a) || hangs(b)) return level(a,b) && meet(outlines(a,mirrored),outlines(b,mirrored))
  // On a table only what stands there as well is in the way.
  if (a.y>0 || b.y>0) return a.y>0 && b.y>0 && meet([corners(a)],[corners(b)])
  return under(a,b) ? meet([backOf(a)],[corners(b)]) : under(b,a) ? meet([corners(a)],[backOf(b)])
    : meet(outlines(a,mirrored),outlines(b,mirrored))
}

// Whether there is something behind the whole width of a piece.
function backed(item,boxes) {
  const [[ax,az],[bx,bz]]=corners(item), turn=(item.turn ?? 0)*rad, [ox,oz]=[-Math.sin(turn)*20,-Math.cos(turn)*20]
  return [.04,.35,.65,.96].every(k=>{
    const [u,v]=[ax+(bx-ax)*k+ox,az+(bz-az)*k+oz]
    return boxes.some(([x,z,w,d])=>u>=x && u<=x+w && v>=z && v<=z+d)
  })
}
// Whether a piece would cover a window, or the mirror of a cabinet.
const glazed=(item,panes)=>panes.some(([x,y,z,w,h,d])=>y<(item.y ?? 0)+kind(item).size[2]-slack && y+h>(item.y ?? 0)+slack &&
  overlap(corners(item),boxCorners([x-250,z-250,w+500,d+500]))>250+slack-125)

// What is wrong with the place of a piece: 'wall', 'item' or 'door', and
// 'loose' for one that hangs where there is no wall.
export function trouble(item,others,{boxes,doors,panes=[],mirrored}) {
  const shape=outlines(item,mirrored), found=[], hits=box=>meet(shape,[boxCorners(box)])
  const crowded=others.some(other=>other.id!==item.id && collide(item,other,mirrored))
  if (item.y>0 && !hangs(item)) return crowded ? ['item'] : []
  if (!kind(item).flat && boxes.some(hits)) found.push('wall')
  if (crowded) found.push('item')
  // A rug under a door is in the way as well if it is thicker than its gap,
  // but nobody would call a flat one an obstacle.
  if (!kind(item).flat && doors.some(hits)) found.push('door')
  if (hangs(item) && !found.length && (!backed(item,boxes) || glazed(item,panes))) found.push('loose')
  return found
}

// Free space next to each side of a piece, up to `far`.
// side: the direction in the plan. It ends at a door, even an open one.
export function gaps(item,others,{boxes,shut=[],mirrored},far=5000) {
  const [x,z,w,d]=bounds(item)
  const around=[...boxes,...shut,...rivals(item,others).flatMap(o=>sides(o,mirrored))]
  return [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dz])=>{
    const along=dx ? [z,z+d] : [x,x+w], edge=dx>0 ? x+w : dx<0 ? x : dz>0 ? z+d : z
    let gap=far, mid=(along[0]+along[1])/2
    for (const [u,v,p,q] of around) {
      const other=dx ? [v,v+q] : [u,u+p]
      const low=Math.max(along[0],other[0]), high=Math.min(along[1],other[1])
      if (high-low<=slack) continue
      const room=dx>0 ? u-edge : dx<0 ? edge-(u+p) : dz>0 ? v-edge : edge-(v+q)
      const depth=dx ? p : q
      if (room<-Math.min(depth,60)-slack || room>=gap) continue
      gap=Math.max(0,room)
      mid=(low+high)/2
    }
    return {side:[dx,dz],gap,open:gap===far,from:dx ? [edge,mid] : [mid,edge],to:dx ? [edge+dx*gap,mid] : [mid,edge+dz*gap]}
  })
}

// Move a piece to a wall or to its neighbour if it is close enough, and in
// line with the edge of that neighbour.
export function snap(item,others,{boxes,mirrored},reach=90) {
  if (!aligned(item.turn ?? 0) && !footprint(item).round) return item
  const {onto,screen,hung}=kind(item), stood=others.filter(o=>o.id!==item.id)
  // Exactly on top of the machine that it belongs to.
  const base=onto && stood.find(o=>o.product===onto && Math.hypot(o.x-item.x,o.z-item.z)<250)
  if (base) return {...item,x:base.x,z:base.z,turn:base.turn}
  const bench=screen && !hung && stood.find(o=>support(item,[o])>0)
  if (bench) return centred(item,bench,reach)
  if (item.y>0 && !hung && !screen && !onto) return item
  const own=bounds(item), next={...item}
  const others2=rivals(item,others).filter(o=>aligned(o.turn ?? 0) || footprint(o).round).flatMap(o=>sides(o,mirrored))
  for (const axis of [0,1]) {
    const cross=1-axis, low=own[axis], size=own[axis+2]
    let best=reach
    const consider=(shift,weight=1)=>{
      if (Math.abs(shift)*weight<Math.abs(best)) best=shift
    }
    for (const [list,isWall] of [[boxes,true],[others2,false]]) for (const box of list) {
      const meets=Math.min(own[cross]+own[cross+2],box[cross]+box[cross+2])-Math.max(own[cross],box[cross])
      if (meets>40) {
        consider(box[axis]+box[axis+2]-low)
        consider(box[axis]-size-low)
      } else if (!isWall && meets>-700) {
        // Line up with a neighbour at either edge or in the middle.
        consider(box[axis]-low,1.6)
        consider(box[axis]+box[axis+2]-size-low,1.6)
        consider(box[axis]+box[axis+2]/2-size/2-low,1.6)
      }
    }
    if (best!==reach) next[axis ? 'z' : 'x']=Math.round((item[axis ? 'z' : 'x']+best)*10)/10
  }
  // A television hangs over the middle of what stands below it.
  const below=hung && stood.find(o=>kind(o).back && !(o.y>0) && !level(next,o) && overlap(corners(next),corners(o))>0)
  return below ? centred(next,below,reach) : next
}
// Level with the middle of another piece that faces the same way.
function centred(item,other,reach) {
  const turn=(other.turn ?? 0)*rad, right=[Math.cos(turn),-Math.sin(turn)]
  if (Math.abs(Math.cos((item.turn ?? 0)*rad-turn))<.99) return item
  const off=(other.x-item.x)*right[0]+(other.z-item.z)*right[1]
  return Math.abs(off)<reach ? {...item,x:Math.round((item.x+off*right[0])*10)/10,z:Math.round((item.z+off*right[1])*10)/10} : item
}
// Something to hang goes to the nearest wall and faces the room.
export function hang(item,{boxes},reach=600) {
  let best=null, least=reach
  for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) for (const [x,z,w,d] of boxes) {
    if (dx ? item.z<z || item.z>z+d : item.x<x || item.x>x+w) continue
    const gap=dx>0 ? x-item.x : dx<0 ? item.x-x-w : dz>0 ? z-item.z : item.z-z-d
    if (gap<-Math.min(100,(dx ? w : d)/2) || gap>=least) continue
    least=gap
    best={dx,dz,gap}
  }
  if (!best) return item
  const {dx,dz,gap}=best, out=gap-kind(item).size[1]/2
  return {...item,x:item.x+dx*out,z:item.z+dz*out,turn:normal(Math.atan2(-dx,-dz)/rad)}
}

// Push a piece out of the walls it was turned or copied into.
export function clear(item,{boxes,mirrored}) {
  let next={...item}
  for (let i=0;i<6;i++) {
    const [x,z,w,d]=bounds(next), shape=outlines(next,mirrored)
    const hit=boxes.find(box=>meet(shape,[boxCorners(box)]))
    if (!hit) return next
    const [u,v,p,q]=hit
    const ways=[[u-w-x,0],[u+p-x,0],[0,v-d-z],[0,v+q-z]].sort((a,b)=>Math.abs(a[0]+a[1])-Math.abs(b[0]+b[1]))
    next={...next,x:next.x+ways[0][0],z:next.z+ways[0][1]}
  }
  return item
}

// A television moves from its bench to the wall behind it, or from the wall
// to the bench below.
function mounted(item,product,others,around) {
  const {hung,size:[,deep]}=catalog[product], to={...item,product}
  if (hung) return hang({...to,y:hung},around,900)
  const bench=others.find(o=>kind(o).top<=900 && kind(o).back && overlap(corners(item),corners(o))>0)
  const next=bench ? {...to,...along(bench,[0,Math.min(0,20+(deep-kind(bench).size[1])/2)]),y:kind(bench).top,turn:bench.turn ?? 0}
    : {...to,...along(item,[0,(deep-kind(item).size[1])/2]),y:0}
  return next
}
// The plan coordinates of a point of the piece.
const along=(item,at)=>{ const [x,z]=placer(item)(at); return {x,z} }

// A piece in another size, and what stands on it. Its back stays where it
// is, and so does an end that touches something. If it does not fit like
// that, it grows to one side.
export function resized(item,product,items,around) {
  if (hangs(item)!==!!catalog[product].hung) return [mounted(item,product,items.filter(o=>o.id!==item.id),around)]
  const top=riders(item,items), others=items.filter(o=>o.id!==item.id && !top.includes(o))
  const turn=(item.turn ?? 0)*rad, right=[Math.cos(turn),-Math.sin(turn)]
  const spare=(footprint(item).w-footprint({product}).w)/2, deeper=(footprint({product}).d-footprint(item).d)/2
  // The middle of a television stays as high as it was hung by hand.
  const [now,then]=[kind(item),catalog[product]]
  const y=!now.hung ? item.y ?? 0 : item.y===now.hung ? then.hung : Math.max(0,item.y+(now.size[2]-then.size[2])/2)
  const touched=aligned(item.turn ?? 0) ? gaps(item,others,around).filter(g=>g.gap<=slack) : []
  const held=[1,-1].filter(k=>touched.some(({side})=>(side[0]*right[0]+side[1]*right[1])*k>.7))
  const tries=[held.length===1 ? held[0] : 0,0,1,-1].map(k=>
    clear({...item,product,y,x:item.x+k*spare*right[0]-deeper*right[1],z:item.z+k*spare*right[1]+deeper*right[0]},around))
  const next=tries.find(t=>!trouble(t,others,around).length) ?? tries[0]
  return [next,...top.map(o=>{
    // As far from the middle as before, but not beyond the new end.
    const end=Math.max(0,(footprint(next).w-footprint(o).w)/2), [u,v]=[o.x-item.x,o.z-item.z]
    const along=u*right[0]+v*right[1], shift=Math.max(-end,Math.min(end,along))-along
    const moved={...o,x:next.x+u+shift*right[0],z:next.z+v+shift*right[1]}
    return {...moved,y:support(moved,[next])}
  })]
}

// The surface under something that stands on furniture, or the floor. What
// hangs stays as high as it is.
export function support(item,others) {
  const {table,onto,hung}=kind(item)
  if (hung) return item.y>0 ? item.y : hung
  if (!table && !onto) return 0
  let y=0
  for (const other of others) {
    const top=table || other.product===onto ? kind(other).top : 0
    if (other.id!==item.id && top>y && overlap([[item.x-1,item.z-1],[item.x+1,item.z-1],[item.x+1,item.z+1],[item.x-1,item.z+1]],corners(other))>0) y=top
  }
  return y
}
// The lamps and loudspeakers that stand on a piece and move along with it.
export const riders=(item,items)=>kind(item).top ? items.filter(o=>o.id!==item.id && o.y>0 && !hangs(o) && support(o,[item])>0) : []

const home={sofa:['거실'],chair:['거실'],table:['거실','주방'],storage:['거실','침실 2','침실 3'],bed:['침실 1','침실 2','침실 3'],
  desk:['침실 3','침실 2','침실 4','침실 1'],rug:['거실','침실 1'],lamp:['거실','침실 1'],audio:['거실'],appliance:['거실','침실 1']}
const kitchens=['주방','보조주방','조리대','주방 조리대','다용도실']
const middle=(plan,name)=>{ const r=plan.rooms.find(r=>r.room===name); return r && [r.x,r.y] }
// The rooms for something that the plan has a place for: next to the
// kitchen, unless its place is drawn.
function utility(plan,place) {
  if (place==='fridge') return kitchens
  const spot=plan.fittings.find(f=>f.item[0]==='washer')?.item, extent=r=>boxAround(r.rings.flat())
  const kitchen=extent(plan.rooms.find(r=>r.room==='주방') ?? plan.rooms[0])
  const away=room=>{ const own=extent(room); return Math.hypot(...[0,1].map(i=>Math.max(0,own[i]-kitchen[i]-kitchen[i+2],kitchen[i]-own[i]-own[i+2]))) }
  const near=plan.rooms.filter(r=>/발코니/.test(r.room)).sort((a,b)=>away(a)-away(b)).map(r=>r.room)
  return [...(spot ? [roomAt(plan,spot[1],spot[2])] : []),'다용도실','보조주방',...near]
}

// A free place for a new piece. `near` is where the visitor looks, in
// `room`; without a room, the usual one for this kind comes first.
export function freeSpot(product,look,items,around,plan,{room,near}={}) {
  const own=catalog[product], names=plan.rooms.map(r=>r.room), usually=own.place ? utility(plan,own.place) : own.rooms ?? home[own.group] ?? []
  const start={product,look,y:own.hung ?? 0,turn:0}
  if (own.place) {
    // Where the plan has a place for it, wherever the visitor is.
    if (!usually.includes(room)) room=near=undefined
    const spot=planned(start,items,around,plan)
    if (spot) return spot
    if (own.place==='washer') near=plan.fittings.find(f=>f.item[0]==='washer')?.item.slice(1,3) ?? middle(plan,'주방')
  }
  if (own.table) {
    const spot=onTable(start,items,plan,room)
    if (spot) return spot
  }
  const usual=[...(own.group==='table' && own.size[2]>600 ? ['주방','거실'] : usually),...names].filter((n,i,all)=>names.includes(n) && all.indexOf(n)===i && !/욕실|팬트리|실외기실|현관/.test(n))
  const order=room && names.includes(room) ? [room,...usual.filter(n=>n!==room)] : usual
  if (own.tuck) for (const name of order) {
    const spot=atTable(start,items,around,plan,name)
    if (spot) return spot
  }
  // Leave space for the chairs around a dining table, near the kitchen.
  if (own.group==='table' && own.size[2]>600) {
    const kitchen=plan.rooms.find(r=>r.room==='주방')
    for (const name of order.filter(n=>n===room || ['주방','거실'].includes(n))) {
      const spot=inRoom(start,items,around,plan,name,near ?? (kitchen && [kitchen.x,kitchen.y]),650)
      if (spot) return spot
    }
  }
  // First with room to open its door, and rather not in front of a window.
  for (const steps of own.ahead ? [[2,1],[0]] : [[0]]) for (const name of order) for (const care of steps) {
    const spot=inRoom(start,items,around,plan,name,near && (own.place || roomAt(plan,...near)===name) ? near : null,0,care)
    if (spot) return spot
  }
  const first=plan.rooms.find(r=>r.room===order[0]) ?? plan.rooms[0]
  return {...start,x:first.x,z:first.y}
}

// The refrigerators stand side by side in their cabinet, and a dryer goes
// next to the washer or on top of it.
function planned(start,items,around,plan) {
  const {size:[wide,deep],place,onto}=catalog[start.product]
  const bay=place==='fridge' && plan.fittings.find(f=>f.bay)?.bay
  if (bay) {
    const {vertical,reverse,opening:[x,z,w,d]}=bay, long=vertical ? d : w, turn=vertical ? reverse ? 90 : 270 : reverse ? 180 : 0
    // Alone in the middle if no other one fits beside it.
    const first=long-wide<560 ? (long-wide)/2 : 2
    for (let u=first;u<=long-wide;u+=10) {
      const item={...start,turn,...(vertical ? {x:reverse ? x+deep/2 : x+w-deep/2,z:z+u+wide/2} : {x:x+u+wide/2,z:reverse ? z+deep/2 : z+d-deep/2})}
      const back=vertical ? {x:reverse ? x+deep/2 : x+w-deep/2} : {z:reverse ? z+d-deep/2 : z+deep/2}
      const own=snap({...item,...back},[],around,60)
      if (free(own,items,around)) return own
    }
  }
  const base=onto && items.find(o=>o.product===onto && !riders(o,items).length)
  if (!base) return
  const [w,d,top]=kind(base).size, name=roomOf(plan,base)
  for (const side of [1,-1]) {
    const item={...start,turn:base.turn,...along(base,[side*(w+wide)/2,(deep-d)/2])}
    if (inside(item,plan,name) && free(item,items,around) && opens(item,items,around)) return item
  }
  return {...start,x:base.x,z:base.z,y:top,turn:base.turn}
}
// Whether there is room in front to open the door.
function opens(item,items,around) {
  const {ahead,size:[w,d]}=kind(item), [low,high]=[-w/2+20,w/2-20]
  const front=[[low,d/2],[high,d/2],[high,d/2+ahead],[low,d/2+ahead]].map(placer(item))
  return !around.boxes.some(box=>overlap(front,boxCorners(box))>slack) &&
    !items.some(o=>o.id!==item.id && !kind(o).flat && !(o.y>0) && meet([front],outlines(o,around.mirrored)))
}

function inside(item,plan,name) {
  const middle=roomOf(plan,item)===name
  const ends=kind(item).hung ? [-1,1].map(k=>infront(item,k*(kind(item).size[0]/2-30))) : outlines(item,plan.mirrored,-30).flat()
  return middle && ends.every(([x,z])=>roomAt(plan,x,z)!=null)
}
const free=(item,items,around)=>!trouble(item,items,around).length
function roomy(item,items,{boxes,mirrored},space) {
  const shape=corners(item,space)
  return !boxes.some(box=>overlap(shape,boxCorners(box))>slack) &&
    !items.some(o=>!kind(o).flat && !(o.y>0) && meet([shape],outlines(o,mirrored)))
}

// Where people usually put it, best place first: a low table and a rug in
// front of the sofa, the television opposite between the loudspeakers, a
// nightstand at the head of the bed.
function wishes({product},items,plan,name) {
  const own=catalog[product], [wide,deep]=own.size, here=items.filter(i=>roomOf(plan,i)===name)
  const from=(item,right,front)=>placer(item)([right,front])
  const sofa=here.find(i=>kind(i).group==='sofa'), bed=here.find(i=>/^malm1/.test(i.product))
  if (product==='strandmonStool') return here.filter(i=>i.product==='strandmon')
    .map(chair=>({at:from(chair,0,kind(chair).size[1]/2+120+deep/2),turn:chair.turn}))
  if (bed && own.bedside) {
    const [w,d]=kind(bed).size
    return [1,-1].map(side=>({at:from(bed,side*(w/2+wide/2+25),-d/2+deep/2),turn:bed.turn}))
      .filter(({at})=>!here.some(i=>kind(i).bedside && Math.hypot(i.x-at[0],i.z-at[1])<150))
  }
  if (own.group==='audio') {
    const bench=here.find(i=>i.product.startsWith('besta'))
    if (bench) {
      const [w,d]=kind(bench).size
      return [-1,1].map(side=>({at:from(bench,side*(w/2+wide/2+80),-d/2+deep/2),turn:bench.turn}))
    }
    if (sofa) return [-1,1].map(side=>({at:from(sofa,side*900,3600),turn:sofa.turn+180}))
  }
  if (own.screen) {
    // On the wall above the bench, or opposite the sofa.
    const bench=here.filter(i=>kind(i).group==='storage' && kind(i).top<=900).sort((a,b)=>shelf(b)-shelf(a))[0]
    if (bench) return [{at:from(bench,0,(deep-kind(bench).size[1])/2),turn:bench.turn}]
  }
  if (!sofa) return []
  const {size:[w,d],parts}=kind(sofa), turn=sofa.turn ?? 0
  // The seats of a sofa with a chaise end further back, beside it.
  const [front,open]=parts ? [parts[0][1]+parts[0][3],plan.mirrored!==!!sofa.flip ? -1 : 1] : [d/2,0]
  if (own.group==='rug') return [{at:from(sofa,0,front+wide/2-250),turn:turn+90}]
  if (product==='holmerud') return [1,-1].map(side=>({at:from(sofa,side*(w/2+deep/2+30),-d/2+wide/2),turn:turn+90}))
  if (own.group==='table' && own.size[2]<600) return [{at:from(sofa,open*(wide/2+120),front+(open ? 300 : 400)+deep/2),turn}]
  if (product==='robot') return [1,-1].map(side=>({at:from(sofa,side*(w/2+wide/2+60),(deep-d)/2),turn}))
  if (product==='purifier') return [-1,1].map(side=>({at:from(sofa,side*(w/2+wide/2+120),(deep-d)/2+60),turn}))
  if (product==='stanbyme') return [1,-1].map(side=>({at:from(sofa,side*(w/2+200),front+550),turn:turn+180+side*45}))
  if (own.screen || product.startsWith('besta')) return [{at:from(sofa,0,3600),turn:turn+180}]
  // A fixed arm reaches over the sofa.
  if (own.group==='lamp' && !own.table) return [1,-1].map(side=>({at:from(sofa,side*(w/2+260),-d/2+220),
    turn:turn+(own.reach ? 45 : (plan.mirrored ? -side : side)>0 ? 210 : 30)}))
  return []
}

// near: as close to this point as possible. space: to keep free all around.
// care: 1 only where its door opens, 2 and without a window behind it.
function inRoom(start,items,around,plan,name,near,space=0,care=0) {
  const own=catalog[start.product], room=plan.rooms.find(r=>r.room===name)
  const xs=room.rings.flat().map(p=>p[0]), zs=room.rings.flat().map(p=>p[1])
  const [x0,x1,z0,z1]=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]
  const wished=wishes(start,items,plan,name)
  const suits=item=>inside(item,plan,name) && free(item,items,around) && (!care || opens(item,items,around)) && (care<2 || !glazed(item,around.panes ?? []))
  for (const {at,turn=0} of wished) {
    const item=snap({...start,x:Math.round(at[0]),z:Math.round(at[1]),turn:normal(turn)},[],around,60)
    // A bench belongs to the wall, even if that is further away.
    if (suits(item) && (own.group!=='storage' || backed(item,around.boxes))) return item
  }
  const goal=wished[0]?.at ?? near ?? [room.x,room.y]
  let best=null, cost=Infinity
  for (const turn of own.back ? [0,90,180,270] : own.size[0]>own.size[1]===(x1-x0>z1-z0) ? [0,90] : [90,0]) {
    const [,,w,d]=bounds({...start,x:0,z:0,turn}), step=100
    for (let x=x0+w/2;x<=x1-w/2+step;x+=step) for (let z=z0+d/2;z<=z1-d/2+step;z+=step) {
      let item={...start,x:Math.round(x),z:Math.round(z),turn}
      if (own.back) {
        // Only with the whole back against a wall.
        item=snap(item,[],around,60)
        if (!backed(item,around.boxes)) continue
      }
      const away=Math.hypot(item.x-goal[0],item.z-goal[1])
      if (away>=cost || !suits(item) || (space && !roomy(item,items,around,space))) continue
      best=item
      cost=away+(own.back ? 0 : turn ? 1 : 0)
    }
    if (best && !own.back) break
  }
  return best
}

// Chairs go to the free sides of a table, 600 mm of width for each.
function atTable(start,items,around,plan,name) {
  const depth=catalog[start.product].size[1]
  for (const table of items) {
    const {group,size:[w,d,h]}=kind(table)
    if (!['table','desk'].includes(group) || h<600 || roomOf(plan,table)!==name) continue
    const seats=[], along=Math.max(1,Math.floor(w/650)), out=d/2+depth/2-170
    if (group==='desk') seats.push([0,out+60,180])
    else {
      for (const side of [1,-1]) for (let i=0;i<along;i++) seats.push([(i+.5)/along*w-w/2,side*out,side>0 ? 180 : 0])
      for (const side of [1,-1]) seats.push([side*(w/2+depth/2-170),0,side>0 ? 270 : 90])
    }
    for (const [u,v,turn] of seats) {
      const [x,z]=placer(table)([u,v])
      const item={...start,x:Math.round(x),z:Math.round(z),turn:normal((table.turn ?? 0)+turn)}
      if (inside(item,plan,name) && free(item,items,around)) return item
    }
  }
}

// A lamp goes to the desk first, loudspeakers, their amplifier and the
// television to its bench or another low cabinet.
const rank=item=>kind(item).group==='desk' ? 2 : kind(item).top>600 ? 1 : 0
const shelf=item=>item.product.startsWith('besta') ? 2 : kind(item).group==='storage' ? 1 : 0
function onTable(start,items,plan,room) {
  const {group,screen,size:[wide,deep]}=catalog[start.product], foot=footprint(start).w, audio=group==='audio' || !!screen
  const suits=({group,top,size:[w]})=>group==='appliance' ? false : screen ? group==='storage' && top<=800 && w>=wide*.8
    : audio ? top<=1100 && group!=='table' && w>=wide+300 : top<900
  const tables=items.filter(t=>kind(t).top && suits(kind(t)) && (!room || roomOf(plan,t)===room))
    .sort((a,b)=>audio ? shelf(b)-shelf(a) : rank(b)-rank(a))
  for (const table of tables) {
    const {size:[w,d],top,round}=kind(table)
    const back=Math.min(0,-d/2+deep/2+20), end=w/2-wide/2-60, middle=[0,back]
    const ends=[[-end,back],[end,back]], rows=wide>deep ? [middle,...ends] : [...ends,middle]
    // A little further to the front if a television hangs behind.
    const spots=screen ? [middle] : audio ? [...rows,...rows.map(([u])=>[u,0])]
      : round ? [[0,-w/2+foot/2+60],[0,0]] : [[-w/2+foot/2+50,-d/2+foot/2+40],[w/2-foot/2-50,-d/2+foot/2+40],[0,0]]
    for (const [u,v] of spots) {
      const [x,z]=placer(table)([u,v])
      const item={...start,x:Math.round(x),z:Math.round(z),y:top,turn:normal((table.turn ?? 0)+(audio ? 0 : u>0 ? 215 : -35))}
      if (!items.some(o=>o.y>0 && (hangs(o) ? collide(item,o) : overlap(corners(o),corners(item))>0))) return item
    }
  }
}
