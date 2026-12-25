import { floorTile } from './flooring.js'
import { fittingOption, kitchenDisplay, optionOutlets } from './paidOptions.js'
import { drawingDatum } from './drawingDatum.js'
import { fridgeOpening } from './optionLayout.js'
import { insideRing } from './pointInRoom.js'
import { areaBasis } from './exclusiveArea.js'

// Use the actual face coordinates as grid edges, not a fixed resolution raster.
// Wall caps, shafts and glazing occupy cells. A threshold separates two floor
// finishes at the door centre without inventing a wall or a bare strip.
export function panelDepth(o) {
  if (o.kind==='door' || o.kind==='gap') return o.threshold??0
  if (o.kind==='glass' && o.depth>265) return o.depth
  if (o.kind==='slide' || o.kind==='cabinet') return 72
  return o.kind==='screen'?96:Math.min(o.depth,225)
}

function layout(plan) {
  const {key,expanded:e}=plan
  const cuts=[], seeds=[]
  const h=(y,a,b)=>cuts.push([a,y,b,y])
  const v=(x,a,b)=>cuts.push([x,a,x,b])
  const add=(name,x,y)=>seeds.push([name,x,y])
  // Short virtual boundaries split open-plan zones. Additional seeds join
  // subcompartments across partitions (showers, fitted cabinets, etc.).
  if (key==='84B') {
    h(7655,3835,5080)
    h(10450,3835,e?10550:8750)
  } else if (!plan.spec.terraces) {
    const [, ,living]=plan.spec.x
    const edges={'63':[4040,5250],'74':[4920,6100],'84A':[5250,6450],
      '84C':[6540,7750],'99':[5250,6500],'113':[5660,6920]}
    const [back,front]=edges[key]
    v(living,back,front)
    if (key==='63') {
      h(4040,6660,9255)
      add('주방',6150,3300)
    }
    if (key==='74') {
      add('현관',4240,3380)
      add('팬트리 1',2200,4590)
    }
    if (key==='84A') add('팬트리 1',3850,5010)
    if (key==='84C') {
      h(6540,plan.paid?.kitchen?6160:7060,10455)
      if (e) { v(10000,1610,3910); h(3910,10000,10150) }
    }
    if (key==='99') add('팬트리 1',4020,5030)
    if (key==='113') {
      add('팬트리 1',4000,5410)
      add('욕실 2',14000,2840)
      if (e) {
        h(2710,7190,11755)
        add('주방',6880,4400)
      }
    }
  } else if (key==='152') {
    h(5500,3380,7560)
    v(8890,5500,6990)
    v(26610,5500,6830)
    add('욕실 1',15900,4390)
    add('드레스룸 3',19200,4100)
    if (e) {
      v(3380,2680,4300)
      add('욕실 3',25000,1150)
      add('팬트리 4',1150,2500)
      add('주방',7900,4100)
    }
  } else if (key==='171') {
    h(5250,9600,13300)
    v(8760,5250,6720)
    h(5250,-65,6880)
    if (!e) v(4960,2770,5250)
    v(29300,5250,6610)
    add('욕실 1',17100,4260)
    add('욕실 3',28400,3310)
    add('욕실 3',28400,4320)
    add('현관',12500,4410)
    add('드레스룸 3',19000,4940)
    if (plan.paid?.entry) add('복도',10520,3520)
    if (e) add('주방',7320,3850)
  } else {
    h(6860,29565,35855)
    add('욕실 1',19000,4580)
    add('욕실 2',14600,4200)
    add('팬트리 1',21800,5100)
    if (key==='197') {
      add('욕실 4',44100,5300)
      add('드레스룸 2',45400,3500)
    } else add('드레스룸 2',49400,e?4720:3840)
  }
  return {cuts,seeds}
}

export function partition(plan,{solids,openings}) {
  const {cuts,seeds}=layout(plan)
  const blocks=solids.map(s=>s.box)
  for (const o of openings) {
    const {axis,start,end,vertical}=o
    const d=panelDepth(o)
    if (d) {
      blocks.push(vertical?[axis-d/2,start,d,end-start]:[start,axis-d/2,end-start,d])
    } else cuts.push(vertical?[axis,start,axis,end]:[start,axis,end,axis])
  }
  const xs=new Set(),ys=new Set()
  function edges(x,y,r,b) {xs.add(x); xs.add(r); ys.add(y); ys.add(b)}
  for (const [x,y,w,h] of blocks) edges(x,y,x+w,y+h)
  for (const cut of cuts) edges(...cut)
  const X=[...xs].sort((a,b)=>a-b),Y=[...ys].sort((a,b)=>a-b)
  const nx=X.length-1,ny=Y.length-1
  const owner=new Int32Array(nx*ny), left=new Uint8Array(owner.length),top=new Uint8Array(owner.length)
  const cell=(x,y)=>y*nx+x
  for (const [x,y,w,h] of blocks) {
    const a=X.indexOf(x),b=X.indexOf(x+w),bottom=Y.indexOf(y+h)
    for (let j=Y.indexOf(y);j<bottom;j++) owner.fill(-1,cell(a,j),cell(b,j))
  }
  for (const [x,y,r,b] of cuts) {
    const i=X.indexOf(x),j=Y.indexOf(y)
    if (x===r) {
      const end=Y.indexOf(b)
      for (let k=j;k<end;k++) left[cell(i,k)]=1
    } else top.fill(1,cell(i,j),cell(X.indexOf(r),j))
  }

  const parts=[]
  for (let start=0;start<owner.length;start++) {
    if (owner[start]) continue
    const id=parts.length+1
    const cells=[start]
    owner[start]=id
    let area=0,outside=false
    const visit=n=>{if (!owner[n]) {owner[n]=id; cells.push(n)}}
    for (let i=0;i<cells.length;i++) {
      const n=cells[i],x=n%nx,y=Math.floor(n/nx)
      if (!x||!y||x===nx-1||y===ny-1) outside=true
      area+=(X[x+1]-X[x])*(Y[y+1]-Y[y])
      if (x && !left[n]) visit(n-1)
      if (x<nx-1 && !left[n+1]) visit(n+1)
      if (y && !top[n]) visit(n-nx)
      if (y<ny-1 && !top[n+nx]) visit(n+nx)
    }
    parts.push({id,cells,outside,area:area/1e6,names:[]})
  }
  function locate(x,y) {
    const col=X.findLastIndex(n=>n<=x),row=Y.findLastIndex(n=>n<=y)
    return parts[owner[cell(col,row)]-1]
  }
  for (const {room,x,y} of plan.rooms) seeds.push([room,x,y])
  for (const [name,x,y] of seeds) {
    const part=locate(x,y)
    if (!part || part.outside) throw Error([plan.key,name,x,y,'outside floor'])
    if (!part.names.includes(name)) part.names.push(name)
  }
  // A reference mark inside a shaft identifies the complete wall-bounded
  // cavity. Its old rectangular estimate never cuts across a floor or wall.
  const marks=plan.key==='84B' ? [[2400,2000],[2700,7600],[8300,5900]]
    : plan.frame.shafts.map(([x,y,w,h])=>[x+w/2,y+h/2])
  for (const [x,y] of marks) {
    const part=locate(x,y)
    if (!part || part.outside || part.names.length) throw Error('설비 공간 경계 '+[plan.key,x,y])
    part.shaft=true
  }
  return {X,Y,nx,ny,owner,parts,blocks,locate}
}

// Trace the exposed cell edges clockwise, collapsing straight runs. A room
// can have multiple contours, for instance on either side of a shower screen.
function outline({X,Y,nx,owner},part) {
  const stride=nx+1
  const edges=new Map()
  function push(a,b) {
    if (!edges.has(a)) edges.set(a,[])
    edges.get(a).push(b)
  }
  for (const n of part.cells) {
    const x=n%nx, y=Math.floor(n/nx), i=y*stride+x
    if (owner[n-nx]!==part.id) push(i,i+1)
    if (owner[n+1]!==part.id) push(i+1,i+1+stride)
    if (owner[n+nx]!==part.id) push(i+1+stride,i+stride)
    if (owner[n-1]!==part.id) push(i+stride,i)
  }
  const rings=[]
  while (edges.size) {
    const first=edges.keys().next().value
    const vertices=[]
    let i=first
    do {
      vertices.push(i)
      const options=edges.get(i)
      const next=options.pop()
      if (!options.length) edges.delete(i)
      i=next
    } while (i!==first)
    const count=vertices.length
    const corners=vertices.filter((v,k)=>2*v!==vertices[(k+count-1)%count]+vertices[(k+1)%count])
    rings.push(corners.map(v=>[X[v%stride],Y[Math.floor(v/stride)]]))
  }
  return rings
}

export function floorPath(rings) {
  return rings.map(points=>'M'+points.join('L')+'Z').join('')
}

export const tiled=name=>!!floorTile(name)

// A removed divider becomes usable floor all the way to its old inside
// face. Project only the balcony runs of the basic outline, splitting at
// returns. This leaves other recesses (e.g. shafts and foyers) alone.
function expansionLimits({key,width,height}) {
  const [outline]=areaBasis(key).rings
  const [dx,dy]=drawingDatum(key,true)
  // Outermost face across a run, in the same dimension frame as the
  // orange outline. The room grid and the blue overlay use CAD coordinates.
  function face(axis,start,end,extreme) {
    const positions=[]
    for (let i=0;i<outline.length;i++) {
      const p=outline[i],q=outline[(i+1)%outline.length]
      if (p[axis]!==q[axis]) continue
      const a=p[1-axis],b=q[1-axis]
      if (Math.min(a,b)<end && Math.max(a,b)>start) positions.push(p[axis])
    }
    return extreme(...positions)
  }
  const box=(l,t,r,b)=>[l+dx,t+dy,r+dx,b+dy]
  const top=(l,r)=>box(l,0,r,face(1,l,r,Math.min))
  const bottom=(l,r)=>box(l,face(1,l,r,Math.max),r,height)
  const right=(t,b,r=width)=>box(face(0,t,b,Math.max),t,r,b)

  // The living room corner below the side glazing belongs to the side once.
  if (key==='84B') return [right(0,3040),right(3040,5650),right(7655,10460),
    right(10460,height),bottom(3835,7140)]
  if (key==='63') return [bottom(0,9255),top(5835,6640),top(6640,9150),top(11215,width)]
  if (key==='74') return [bottom(0,10155),top(6200,9250),top(9250,10050),top(12300,width)]
  if (key==='84A') return [bottom(0,10455),top(4130,6470),top(6470,9555),top(9555,12325),top(12325,width)]
  if (key==='84C') return [bottom(0,10455),right(0,3940,12360),top(12360,width)]
  if (key==='99') return [bottom(0,11555),top(4460,10680),top(13340,width)]
  if (key==='113') return [bottom(0,11755),bottom(15915,width),top(5140,11655),top(11655,11755),top(14780,width)]
  if (key==='152') return [top(4450,6975),top(6975,9695),top(20800,width),
    bottom(3380,8890),bottom(12260,19340),bottom(22050,26590)]
  if (key==='171') return [top(4900,7670),top(7670,11100),top(20200,25940),top(25940,width),
    bottom(2950,8760),bottom(13330,20710),bottom(24035,29200)]
  // 192/197 keep the divider at y=2110 behind the utility space and
  // secondary kitchen. Stop there to avoid counting the unchanged pantry.
  const shared=[top(6255,12785),box(26650,0,31120,2110),top(31120,35930),
    bottom(6255,11445),bottom(14710,22990),bottom(29565,35855)]
  if (key==='192') return [...shared,top(48205,width),bottom(44590,48330)]
  return [...shared,right(4280,4455),right(4455,7925)]
}

const isUnexpanded=name=>/발코니|다용도실|실외기실/.test(name)

// Sum the same floor cells that form the SVG rooms. The blue expansion
// overlay is the intersection of the indoor floor with disjoint limits.
// The area of built-ins is already included, regardless of layer visibility.
function measureFloor(plan,{parts,X,Y,nx}) {
  const limits=plan.expanded?expansionLimits(plan):[]
  let indoor=0,remaining=0,addedMM2=0
  for (const part of parts) {
    const [name]=part.names
    if (!name || part.outside || part.shaft) continue
    if (isUnexpanded(name)) {
      remaining+=part.area
      continue
    }
    indoor+=part.area
    for (const [l,t,r,b] of limits) for (const cell of part.cells) {
      const x=cell%nx,y=Math.floor(cell/nx)
      const w=Math.min(r,X[x+1])-Math.max(l,X[x])
      const h=Math.min(b,Y[y+1])-Math.max(t,Y[y])
      if (w>0 && h>0) addedMM2+=w*h
    }
  }
  const added=addedMM2/1e6
  return {indoor,remaining,added,service:added+remaining,total:indoor+remaining}
}

export function serviceOverlay(plan) {
  const retained=plan.rooms.filter(r=>isUnexpanded(r.room))
  // Adjacent contours of the same fill meet at door thresholds.
  const kept=retained.map(r=>r.path).join('')
  if (!plan.expanded) return {kept}
  const limits=expansionLimits(plan)
  const limitsPath=limits.map(([x,y,r,b])=>'M'+x+' '+y+'H'+r+'V'+b+'H'+x+'Z').join('')
  const floor=plan.rooms.filter(r=>!retained.includes(r)).map(r=>r.path).join('')
  return {kept,limitsPath,floor}
}

// Bathroom symbols use a rear connection point (WC), the bowl centre
// (basin), or an alcove with one exposed edge (tub and shower).
function fitPlumbing(blocks,item) {
  const [kind,x,y,w=0,h,back]=item
  if (!['wc','basin','bath','shower'].includes(kind)) return item
  function face(axis,at,along,sign) {
    let closest=Infinity
    for (const box of blocks) {
      const start=box[1-axis],end=start+box[3-axis]
      if (along<start || along>=end) continue
      const edge=box[axis]+(sign>0?box[axis+2]:0)
      const gap=sign*(at-edge)
      if (gap>=-60 && gap<closest) closest=gap
    }
    return closest<400?at-sign*closest:at
  }
  if (kind==='wc'||kind==='basin') {
    const [dx,dy]=({0:[1,0],90:[0,1],180:[-1,0],'-90':[0,-1]})[w]
    const d=kind==='basin'?220:0
    return [kind,dx?face(0,x-d*dx,y,dx)+d*dx:x,dy?face(1,y-d*dy,x,dy)+d*dy:y,w]
  }
  const l=face(0,x,y+h/2,1),t=face(1,y,x+w/2,1)
  const r=face(0,x+w,y+h/2,-1),b=face(1,y+h,x+w/2,-1)
  return w>h?[kind,l,back==='bottom'?b-h:t,r-l,h,back]:[kind,back==='right'?r-w:l,t,w,b-t]
}

// Intersect a cabinet envelope with the same wall and window faces used
// for flooring. Keep virtual room boundaries open under continuous worktops.
function fitFixture({X,Y,nx,owner,parts,blocks},item,plan) {
  const [kind,l,t,w,h]=item
  if (kind!=='storage' && kind!=='counter' && kind!=='fridge') return {item:fitPlumbing(blocks,item)}
  function range(axis,min,max) {
    const start=axis.findLastIndex(n=>n<=min)
    const end=axis.findIndex(n=>n>=max)
    return {start,coords:[min,...axis.slice(start+1,end),max]}
  }
  const {start:x0,coords:xs}=range(X,l,l+w)
  const {start:y0,coords:ys}=range(Y,t,t+h)
  // Leave one empty column at each end so neighbouring rows never touch.
  const stride=xs.length+1
  const mask=new Uint8Array(stride*(ys.length-1))
  for (let y=0;y<ys.length-1;y++) for (let x=0;x<xs.length-1;x++) {
    const part=parts[owner[(y+y0)*nx+x+x0]-1]
    if (!part || part.outside || part.shaft) continue
    mask[y*stride+x+1]=1
  }
  // A stepped partition can leave a sliver of the neighbouring room inside
  // the envelope. Only trace cells connected to the centre of the fitting.
  const cx=xs.findIndex(x=>x>l+w/2),cy=ys.findIndex(y=>y>t+h/2)-1
  const seed=cy*stride+cx
  if (!mask[seed]) throw Error('가구 기준점과 벽 겹침 '+item)
  const cells=[seed]
  mask[seed]=2
  for (let i=0;i<cells.length;i++) {
    const n=cells[i]
    for (const next of [n-1,n+1,n-stride,n+stride]) {
      if (mask[next]!==1) continue
      mask[next]=2
      cells.push(next)
    }
  }
  const rings=outline({X:[null,...xs],Y:ys,nx:stride,owner:mask},{id:2,cells})
  if (kind==='fridge') {
    // The right jamb of 84B sits against a step in the pantry wall.
    // Measure the usable depth of each run separately from its front face.
    const [,,,,,a,b,front]=item
    const vertical=h>w
    const reverse=front==='right' || front==='up'
    const ring=rings[0]
    const axis=ring.map(p=>p[vertical?1:0])
    const start=Math.min(...axis), end=Math.max(...axis)
    function rect(a,b) {
      const depths=[]
      for (const [i,[x,z]] of ring.entries()) {
        const u=axis[i],v=axis[(i+1)%ring.length]
        if (Math.min(b,Math.max(u,v))<=Math.max(a,Math.min(u,v))) continue
        const d=vertical ? (reverse?l+w-x:x-l) : (reverse?z-t:t+h-z)
        if (d>0) depths.push(d)
      }
      const depth=Math.min(...depths)
      return vertical ? [reverse?l+w-depth:l,a,depth,b-a] : [a,reverse?t:t+h-depth,b-a,depth]
    }
    const [from,to]=fridgeOpening(plan,start,end,a,b)
    const sides=[rect(start,from),rect(to,end)]
    const opening=rect(from,to)
    return {item,rings,path:floorPath(rings),bay:{vertical,sides,opening,reverse}}
  }
  return {item,rings,path:floorPath(rings)}
}

export function alignRooms(plan,geometry) {
  const grid=partition(plan,geometry)
  const regions=new Map()
  const unoccupied=[],shafts=[]
  for (const part of grid.parts) {
    if (part.outside) continue
    const [name,other]=part.names
    if (other) throw Error('공간 경계 누락 '+[plan.key,name,other])
    const rings=outline(grid,part)
    if (part.shaft) { shafts.push(...rings); continue }
    if (!name) { unoccupied.push(...rings); continue }
    if (!regions.has(name)) regions.set(name,{rings:[],area:0})
    const region=regions.get(name)
    region.rings.push(...rings)
    region.area+=part.area
  }
  const rooms=plan.rooms.map(room=>{
    const {rings,area}=regions.get(room.room)
    const points=rings.flat()
    const span=axis=>{
      const coordinates=points.map(p=>p[axis])
      return Math.round(Math.max(...coordinates)-Math.min(...coordinates))
    }
    return {...room,rings,path:floorPath(rings),points:rings[0],area,pyeong:area*.3025,
      width:span(0),height:span(1),tiled:tiled(room.room)}
  })
  const fittings=plan.frame.fittings.map(item=>fitFixture(grid,item,plan))
  if (plan.paid) for (const fitting of fittings) {
    fitting.option=fittingOption(plan,fitting.item)
    if (fitting.option==='wardrobeMove') {
      const ring=fitting.rings[0], x=ring.map(p=>p[0]), z=ring.map(p=>p[1])
      const [l,r,t,b]=[Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)]
      const bedroom=rooms.find(r=>r.rings.some(poly=>insideRing(poly,(l+r)/2,(t+b)/2)))
      const left=bedroom?.rings.some(poly=>insideRing(poly,l-165,(t+b)/2))
      fitting.mirror=[left?l-5:r,t+25,5,b-t-50]
    }
    const display=kitchenDisplay(plan.key,fitting)
    if (display) fitting.display=display
    const [kind,,,,,id,front]=fitting.item
    if (plan.expanded && kind==='storage' && id.startsWith('powder')) {
      // 113 keeps the free style choice and has a separate display case in the split layout.
      if (plan.paid.dress==='split' && front==='down') fitting.dressCase=true
      else fitting.powderStyle=fitting.option && plan.key!=='113'?'integrated':plan.selection.powder??'seated'
    }
  }
  for (const item of plan.frame.optional??[]) fittings.push({...fitFixture(grid,item),optional:true})
  const electrical=optionOutlets(plan,grid.locate)
  return {...plan,rooms,geometry,fittings,shafts,electrical,floorAreas:measureFloor(plan,grid),voids:floorPath(unoccupied),shaftPath:floorPath(shafts)}
}
