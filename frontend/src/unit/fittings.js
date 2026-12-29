import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { gasRange, sinkBowl } from './appliances.js'
import { alongWall, paint as p } from './geometry.js'
import { bathroom, bathroomSpec } from './bathroom.js'
import { openingProfile } from './structure.js'
import { fixtureGroup } from './options.js'
import { kitchenDisplay, pantryBoards, pantryContents } from './kitchenDisplay.js'
import { counterFaces, facing } from './roomSurfaces.js'

import { bounds as envelope, cabinetRun } from '../plan/optionLayout.js'
import { builtInFridge } from './fridge.js'
import { dishwasherFront, electricCooktop, independentHood } from './installedKitchen.js'

// Local u runs along the cabinet, v from its back towards the aisle.
function run(points,direction) {
  const spec=cabinetRun(points,direction)
  const {front,vertical,depth}=spec
  const [x,z]=envelope(points)
  return {...spec,box:alongWall({x,z,vertical,depth,flip:front==='left' || front==='up'})}
}

function vanityStool(base,{box,length,depth},finish) {
  const stool=Math.min(340,length-110,depth-24)
  box(base,(length-stool)/2,Math.max(8,depth-stool-8),396,stool,stool,42,p.ivory,14)
  for (const u of [(length-stool)/2+24,(length+stool)/2-54]) {
    for (const v of [Math.max(12,depth-stool+16),depth-65]) box(base,u,v,0,30,30,396,finish)
  }
}

// 113 free options p. 13 and the model home's multi-room. The open
// shelves face along the counter, towards the mirror's opposite end.
function vanity113({base,upper},{rings:[points],item,powderStyle},f) {
  const cabinet=run(points,item[6])
  const {box,length,depth}=cabinet
  const standing=powderStyle==='standing', height=standing?870:735
  const face=f.vanityFront, stone=f.vanityTop
  base.footprint(points,1050)
  if (standing) {
    box(base,0,1,2,length,depth-38,height-2,face)
    box(base,0,depth-37,2,length,7,height-2,p.seam)
    for (const u of [0,length/2]) {
      for (const [y,h] of [[3,354],[380,232],[615,232]])
        box(base,u+2,depth-30,y,length/2-4,22,h,face,2)
    }
  } else {
    for (const u of [0,length-22]) box(base,u,1,1,22,depth-6,height-1,face)
    for (const u of [22,length/2]) {
      box(base,u+2,1,1,length/2-26,16,height-137,face)
      box(base,u+2,1,height-130,length/2-26,depth-9,125,face,2)
    }
    vanityStool(base,cabinet,face)
  }
  const top=height+20, rail=top+145, head=2360
  const end=length-205
  box(base,0,0,height,length,depth,20,stone,1)
  box(base,18,1,top,end-18,21,rail-top,stone)
  box(upper,18,1,rail,end-18,18,head-rail,face)
  box(upper,19,19,rail+1,end-20,5,head-rail-1,p.mirror)
  for (const u of [0,length-18]) {
    box(base,u,1,top,18,depth-2,1050-top,face)
    box(upper,u,1,1050,18,depth-2,head-1050,face)
  }
  for (const v of [1,depth-19]) {
    box(base,end,v,top,187,18,1050-top,face)
    box(upper,end,v,1050,187,18,head-1050,face)
  }
  for (let i=1;i<=3;i++) {
    box(upper,end+3,19,top+(head-top)*i/4-9,184,depth-38,18,face,1)
  }
  box(upper,0,1,head,length,depth-2,28,face)
  box(upper,18,128,head-7,end-18,24,7,p.glow)
}

function storage({base,upper},points,front,f,id,powderStyle) {
  const {box,length,depth}=run(points,front)
  const number = Math.max(2,Math.round(length/468))
  const powder=id.startsWith('powder')
  const integrated=powderStyle==='integrated'
  const finish=integrated?f.shelf:id==='tall'?f.tall:f.cabinet
  const unit = length/number
  base.footprint(points,1050)
  if (powderStyle) {
    const standing=powderStyle==='standing'
    const height=standing?870:735
    box(base,0,0,height,length,depth,32,integrated?f.shelf:f.natural)
    if (standing) {
      for (const u of [0,unit]) for (const y of [58,328,598])
        box(base,u+3,0,y,unit-6,depth-9,262,finish)
      if (number>2) box(base,2*unit,0,58,length-2*unit,depth-9,802,finish)
    } else {
      for (const u of [0,length-28]) box(base,u,0,0,28,depth,height,finish)
      box(base,28,0,height-126,length-56,depth-10,122,finish)
      vanityStool(base,{box,length,depth},finish)
    }
    if (integrated) {
      // Continue the shelf finish and light across the vanity (catalogue p. 44).
      box(base,28,0,0,length-56,12,height-126,f.backing)
      box(upper,0,0,height+32,length,22,2200-height-32,f.backing)
      box(upper,38,22,height+64,length-76,5,2090-height,p.mirror)
      for (const u of [38,length-66]) box(upper,u,27,height+64,28,4,2090-height,p.glow)
      box(upper,0,0,2200,length,depth,26,f.shelf)
      box(upper,24,depth-60,2176,length-48,16,10,p.led)
    } else {
      box(upper,0,0,height+34,length,22,1275,p.frame)
      box(upper,18,22,height+52,length-36,5,1239,p.mirror)
    }
    return
  }
  for (const [layer,y,h] of [[base,61,990],[upper,1051,1310]]) {
    if (powder && layer===upper) continue
    const height=powder?751:h
    layer.polygon(points,y,height,'#b4aba0')
    for (let i=0;i<number;i++) {
      // Clear the underside of the lower case and the top of the upper one.
      box(layer,i*unit+3,depth-2,layer===base?y+1:y,unit-6,3,height-1,finish)
    }
  }
  base.polygon(points,2,59,p.dark)
  if (powder) {
    base.polygon(points,812,32,f.vanityTop)
    box(upper,0,0,875,length,22,1300,p.frame)
    box(upper,18,22,893,length-36,5,1264,p.mirror)
    return
  }
  // Recessed handles and a thin shadow line between cabinet doors.
  for (let i=1;i<number;i+=2) {
    box(base,i*unit-6,depth,725,12,3,293,p.wood)
  }
}

function counter({base},points,sinks,fitting,f,plan) {
  const front=fitting.item[6]
  const {cooking,dishwasher:machine}=plan.installation
  const dishwasher=machine?.counter===fitting?machine:null
  const oven=cooking?.hob && cooking.counter===fitting?cooking:null
  const [x,z,w,d] = envelope(points)
  // 171-P has separate bowls on the back wall and on the island.
  const sink=sinks.find(([,a,b])=>a>x && a<x+w && b>z && b<z+d)
  let hole
  if (sink) {
    const [,cx,cz,angle,size=860]=sink
    const dx=angle?211:size/2-9, dz=angle?size/2-9:211
    hole=[[cx-dx,cz-dz],[cx+dx,cz-dz],[cx+dx,cz+dz],[cx-dx,cz+dz]]
  }
  base.footprint(points,hole?690:908)
  base.polygon(points,12,70,'#a3998e',hole)
  base.polygon(points,82,788,f.lowerDoor,hole)
  base.polygon(points,870,38,f.top,hole)
  const {box,length,depth,start:origin}=run(points,front)
  box(base,1,depth-1,82,length-2,3,788,'#948b81')
  // Partition the lower doors around both appliances, including the
  // return in 84C where the oven and dishwasher share a counter.
  const gaps=[]
  if (dishwasher) gaps.push([dishwasher.offset,dishwasher.width])
  if (oven) {
    const left=(oven.vertical?oven.z:oven.x)-origin-300
    gaps.push([left,600])
    box(base,left+3,depth,82,594,5,247,f.lowerDoor,2)
    box(base,left+3,depth,800,594,5,43,f.lowerDoor,2)
  }
  let cursor=0
  for (const [end,width] of [...gaps.sort((a,b)=>a[0]-b[0]),[length,0]]) {
    const start=cursor
    cursor=end+width
    if (end-start<12) continue
    const n=Math.max(1,Math.round((end-start)/542)),span=(end-start)/n
    for (let i=0;i<n;i++) {
      box(base,start+i*span+3,depth,82,span-6,5,511,f.lowerDoor,2)
      box(base,start+i*span+3,depth,603,span-6,5,240,f.lowerDoor,2)
    }
  }
  if (dishwasher) dishwasherFront(base,dishwasher,f.lowerDoor,plan.mirrored)
}

// The VR kitchens have an open, lit space above the doors. A raised
// front edge hides the tape. Only the standard run has a ceiling filler.
function upperRun(upper,f,face,start,end,special,hood=false) {
  const length=end-start
  function slab(u,v,y,w,d,h,...finish) {
    const [x,z,width,depth]=facing(face,start+u,w,d,v)
    upper.box(x,z,y,width,depth,h,...finish)
  }
  const count=Math.max(1,Math.round(length/(special?.flap?990:465)))
  const span=length/count
  const bottom=hood?1615:1470
  const top=special?.top??2380
  const body=special?top-12:top
  slab(0,0,bottom,length,341,body-bottom,f.upper)
  slab(0,341,bottom,length,2,top-bottom,'#928c82')
  if (special) {
    slab(0,325,body,length,16,12,f.upper)
    slab(12,288,body,length-24,24,7,p.cove)
    const [x,z,w,d]=facing(face,start,length,0,300)
    special.strips.push([x,z,x+w,z+d])
  } else slab(0,0,top,length,357,20,p.frame)
  for (let i=0;i<count;i++) {
    if (special && f.upperDoor[1]==='cabinetGlass') {
      // The upright frosted doors in 74 have a wider dark perimeter
      // than the horizontal bronze flap in 113.
      const inset=special.flap?17:34
      slab(i*span+2,342,bottom+6,span-4,22,top-bottom-12,'#403733')
      slab(i*span+inset,361,bottom+inset+5,span-2*inset,5,top-bottom-2*(inset+5),f.upperDoor)
      if (special.flap) slab(i*span+18,366,bottom+62,span-36,2,6,p.steel)
    } else slab(i*span+2,342,bottom+6,span-4,22,top-bottom-12,f.upperDoor,3)
    slab(i*span+14,355,bottom-3,span-28,10,12,'#b4a792',3)
  }
  if (hood) {
    slab(3,0,1550,length-6,572,65,f.hood,6)
    slab(12,30,1546,length-24,510,5,'#4b4a46')
    for (let i=0;i<19;i++) slab(42,46+19*i,1542,length-84,8,6,p.steel)
    slab(54,479,1540,length-108,32,8,p.glow)
    slab(5,571,1557,length-10,4,41,'#353533')
    for (let i=0;i<4;i++) slab(length-138+i*28,575,1572,12,3,9,p.steel)
  } else {
    slab(0,0,bottom-18,length,349,18,f.upper)
    slab(22,228,bottom-22,length-44,32,6,p.glow)
    if (special) slab(0,326,bottom-24,length,20,8,p.led)
  }
}

function kitchen84A(upper,plan,counters,f,special) {
  const wall=counters[plan.expanded?1:0].rings[0]
  const [,,hobZ]=plan.fittings.find(f=>f.item[0]==='hob').item
  const side=Math.max(...wall.filter(([x])=>x<7100).map(([x])=>x))
  const [left,back,width]=envelope(counters[0].rings[0])
  const start=plan.expanded ? back+368 : back
  const corner=plan.expanded && envelope(counters[2].rings[0])
  const end=corner ? corner[1] : 5160
  if (plan.expanded) {
    const [,sinkX]=plan.fittings.find(f=>f.item[0]==='sink').item
    const window=plan.geometry.openings.find(o=>o.kind==='glass' && o.axis===100 && o.start<sinkX && o.end>sinkX)
    const gap=window.end-window.start
    const [,head]=openingProfile(window)
    for (const [a,b] of [[left,window.start-20],[window.end+20,left+width]]) {
      upperRun(upper,f,{axis:back,side:1},a,b,special)
    }
    upper.box(window.start-20,back,head,gap+40,71,2400-head,p.frame)
    // Use the clipped counter edge so the upper cabinets also turn back
    // to the pantry jamb, including on floors with a thicker hob wall.
    const [x,z]=corner
    upperRun(upper,f,{axis:z,side:1},x,side+364,special)
  }
  const hood=800
  const face={vertical:true,axis:side,side:1}
  upperRun(upper,f,face,start,hobZ-hood/2,special)
  if (!special) upperRun(upper,f,face,hobZ-hood/2,hobZ+hood/2,null,true)
  upperRun(upper,f,face,hobZ+hood/2,end,special)
  if (!corner) upper.box(side,end,1452,364,16,928,f.upper,3)
}

// 84B expanded plan, catalogue p. 7. Only the worktop continues past W8.
// W9 and W10 are the solid stretches on either side of the sink window.
function towerKitchen(upper,plan,counters,f,special) {
  const wall=id=>plan.geometry.solids.find(s=>s.id===id)
  const [edge,back]=wall('W8').box
  const {box:[corner],start:windowEnd}=wall('W9')
  const {box:[side],end:windowStart}=wall('W10')
  const sinkRun=counters.find(g=>g.item[6]==='left')
  const [,sinkStart]=envelope(sinkRun.rings[0])
  const [,hob]=plan.fittings.find(g=>g.item[0]==='hob').item
  const hoodStart=hob-380, hoodEnd=hob+380
  const depth=364
  const face={axis:back,side:-1}
  upperRun(upper,f,{vertical:true,axis:side,side:-1},sinkStart,windowStart-20,special)
  upperRun(upper,f,{vertical:true,axis:corner,side:-1},windowEnd+20,back-depth,special)
  upperRun(upper,f,face,hoodEnd,corner,special)
  if (!special) {
    // Close the narrow reveal at the wall end without shifting the hood off the hob.
    upperRun(upper,f,face,hoodStart,hoodEnd,null,true)
    if (hoodStart>edge) upper.box(edge,back-depth,1615,hoodStart-edge,depth,785,f.upper)
  }
}

// Fit each wall run to the same direction as its drawers. Split at every
// opening, leaving the sink window clear, and centre the hood on the hob.
function planKitchen(upper,plan,counters,f,special,standalone) {
  const [,hx,hz,angle]=plan.fittings.find(f=>f.item[0]==='hob').item
  let hood=false
  for (const {item,rings:[points]} of counters) {
    if (item[5]!=='wall') continue
    const {start,length,vertical,back,side,depth}=cabinetRun(points,item[6])
    const face={vertical,axis:back,side}
    const [x,z,w,d]=envelope(points)
    const hasHob=hx>x && hx<x+w && hz>z && hz<z+d
    const center=vertical?hz:hx
    const openings=plan.geometry.openings.filter(o=>o.vertical===vertical && Math.abs(o.axis-back)<300)
    const breaks=openings.map(o=>[o.start-20,o.end+20])
    // In the 74 and 113 tours the entire wall section containing
    // the hood stays bare, up to the next window or corner.
    const bare=hasHob && special && (plan.key==='74' || plan.key==='113')
    if (hasHob && !bare) breaks.push([center-380,center+380])
    // Leave a reveal narrower than the cabinet depth clear for a flap
    // door, in particular the 150 mm between the window and hood in 99.
    const minWidth=special?.flap?364:100
    // A stepped jamb can move the back of the counter into the room.
    // Mount each cabinet and its light on the corresponding back edge.
    const along=vertical?1:0
    function mounted(a,b) {
      for (const [i,p] of points.entries()) {
        const q=points[(i+1)%points.length]
        const axis=p[1-along]
        if (axis!==q[1-along] || (axis-back)*side+364>depth) continue
        const from=Math.max(a,Math.min(p[along],q[along]))
        const to=Math.min(b,Math.max(p[along],q[along]))
        if (to-from>=minWidth) upperRun(upper,f,{...face,axis},from,to,special)
      }
    }
    let cursor=start
    for (const [a,b] of [...breaks.sort(([a],[b])=>a-b),[start+length,Infinity]]) {
      if (cursor>=start+length) break
      const end=Math.min(start+length,a)
      if (end-cursor>=minWidth && !(bare && center>=cursor && center<=end))
        mounted(cursor,end)
      cursor=Math.max(cursor,b)
    }
    if (!standalone && hasHob && !openings.some(o=>o.start<center+380 && o.end>center-380)) {
      const a=Math.max(start,center-380), b=Math.min(start+length,center+380)
      upperRun(upper,f,face,a,b,null,true)
      hood=true
    }
  }
  if (!hood && !standalone) {
    // A peninsula has no backing wall for a row of doors.
    const w=angle?540:760,d=angle?760:540
    upper.box(hx-170,hz-145,1630,340,290,ceilingHeightFor(plan)-1630,f.hood)
    upper.box(hx-w/2,hz-d/2,1550,w,d,80,f.hood,8)
    upper.box(hx-w/2+16,hz-d/2+16,1546,w-32,d-32,4,p.black)
    upper.box(hx-200,hz-15,1542,400,30,4,p.glow)
  }
}

// The open bay runs along the bathroom wall in 84A and the pantry wall in
// 84B. Only the two sides occupy the floor. Door splits and heights are
// illustrative because the plan locates the opening in plan view only.
function emptyFridgeBay({base,upper},{vertical,sides,opening,reverse},finish) {
  const reveal='#b7aea2'
  function face(part,[x,z,w,d],y,height,count) {
    const span=(vertical?d:w)/count
    for (let i=0;i<count;i++) {
      const u=i*span+2
      if (vertical) part.box(reverse?x+w-20:x,z+u,y,20,span-4,height,finish,3)
      else part.box(x+u,reverse?z:z+d-20,y,span-4,20,height,finish,3)
    }
  }
  function body(part,[x,z,w,d],y,height) {
    if (vertical) part.box(reverse?x:x+20,z,y,w-20,d,height,reveal)
    else part.box(x,reverse?z+20:z,y,w,d-20,height,reveal)
  }
  for (const rect of sides) {
    const [x,z,w,d]=rect
    const span=vertical?d:w
    base.block(...rect)
    if (span<100) {
      base.box(x,z,0,w,d,1050,finish)
      upper.box(x,z,1050,w,d,1340,finish)
      continue
    }
    const count=span>800?2:1
    body(base,rect,0,1050)
    body(upper,rect,1050,1340)
    face(base,rect,66,981,count)
    face(upper,rect,1052,889,count)
    face(upper,rect,1946,428,count)
  }
  body(upper,opening,1940,450)
  face(upper,opening,1946,428,Math.round((vertical?opening[3]:opening[2])/500))
}

// Open system shelving. The short return in pantry 3 stops under its window.
// Only the actual boards shade the floor. The aisle ends at the shelf edge.
function shelves({base,upper},points,id,low,finish,backing,front) {
  const [x,z,w,d]=envelope(points)
  const dressing=id.startsWith('dress'), alongZ=d>w
  const length=alongZ?d:w, depth=alongZ?w:d
  const columns=Math.max(1,Math.round(length/(dressing?850:605)))
  const span=(length-32)/columns
  const board=[finish[0],alongZ?'shelfZ':'shelfX',finish[2],finish[3]]
  const rail=backing?p.graphite:p.steel
  const layers=low?pantryBoards.slice(0,3):dressing?[135,1900,2200]:pantryBoards
  const height=layers.at(-1)
  const box=alongWall({x,z,vertical:alongZ})
  base.footprint(points)
  const reverse=front==='left'||front==='up'
  if (backing) {
    const light=reverse?44:depth-60
    for (const y of [1890,2190]) box(upper,24,light,y,length-48,16,10,p.led)
    const back=reverse?depth-12:0
    box(base,1,back,0,length-2,12,1050,backing)
    box(upper,1,back,1050,length-2,12,1190,backing)
  }
  for (const y of layers) {
    const layer=y<1050?base:upper
    // Preserve the top elevation used by the window clearance and contents.
    layer.polygon(points,y+(backing?0:6),backing?26:20,board)
    // Even a thin board needs one 50 mm cell in the contact shadow grid.
    layer.occluders.push([[x,y-9,z],[x+w,y+41,z+d]])
  }
  for (let i=0;i<=columns;i++) {
    const u=i*span+16
    if (backing) {
      // Recessed wall tracks on the illuminated dressing system.
      const v=reverse?depth-16:12
      box(base,u-4,v,0,8,4,1050,rail)
      box(upper,u-4,v,1050,8,4,1150,rail)
      continue
    }
    // The exhibit has one silver standard at each joint. The shelf clips
    // run across its depth, leaving the entire front of the bay open.
    const v=depth/2
    const post=(part,y,h)=>{
      box(part,u-7,v-27,y,14,54,h,rail)
      for (const edge of [v-32,v+27]) box(part,u-10,edge,y,20,5,h,p.lever)
    }
    post(base,16,Math.min(height,1050)-16)
    if (!low) post(upper,1050,height-1050)
    box(base,u-14,v-35,0,28,70,16,rail)
    for (const y of layers) {
      const layer=y<1050?base:upper
      const clips=i===0?[0]:i===columns?[-1]:[-1,0]
      for (const side of clips) {
        const start=u+side*21+1
        box(layer,start,-1,y+5,19,depth+2,22,rail)
        for (const end of [-3,depth-1]) box(layer,start,end,y+4,19,4,24,p.lever,1)
      }
    }
  }
  if (!dressing || low) return
  for (let i=0;i<columns;i++) {
    const u=16+i*span
    const section=(x>13000?columns-1-i:i)%3
    if (section===0) {
      for (const y of [490,845,1200,1555]) box(y<1050?base:upper,u+5,20,y,span-10,depth-40,28,board)
    } else {
      // Single and double hanging bays, with brackets under the upper shelf.
      for (const y of section===1?[1790]:[905,1790]) {
        const layer=y<1050?base:upper
        if (alongZ) layer.rod(x+w/2,z+u,y,x+w/2,z+u+span,y,14,rail)
        else layer.rod(x+u,z+d/2,y,x+u+span,z+d/2,y,14,rail)
        for (const t of [u,u+span-14]) box(layer,t,backing&&reverse?depth/2:12,y-11,14,depth/2-12,22,rail)
      }
    }
  }
}

export function fittings(layer,plan,f,faces) {
  const options=plan.selection??{}
  const sinks=plan.fittings.filter(f=>f.item[0]==='sink').map(f=>f.item)
  const counters=plan.fittings.filter(f=>f.item[0]==='counter')
  for (const fitting of plan.fittings) {
    const {item,rings,bay,option,display}=fitting
    if (item[0]==='washer') continue
    const id = fixtureGroup(item)
    const layers = layer(id)
    const {base} = layers
    const [kind,x,z] = item
    if (plan.key==='113' && fitting.powderStyle) {
      vanity113(layers,fitting,f)
    } else if (fitting.dressCase) {
      // 113 split layout only. The glass display has no specified stone
      // top. Continue the dressing shelf finish as a visual estimate.
      const {box,length,depth}=run(rings[0],item[6])
      base.footprint(rings[0])
      box(base,0,0,45,length,depth,690,f.shelf)
      box(base,0,0,735,length,depth,25,f.shelf)
      box(base,0,0,760,length,18,290,f.backing)
      box(layers.upper,0,0,1050,length,18,1270,f.backing)
      for (const u of [0,length/2-12,length-24]) {
        for (const [part,y,h] of [[base,760,290],[layers.upper,1050,1270]])
          box(part,u,0,y,24,depth,h,p.dark)
      }
      for (const y of [1070,1380,1690,2000,2310]) {
        box(layers.upper,0,0,y,length,depth-20,16,f.shelf)
        box(layers.upper,24,64,y-10,length-48,15,10,p.glow)
      }
      box(layers.glass,0,depth-18,764,length,12,1547,p.glass)
    } else if (display) {
      kitchenDisplay(layers,layer('displayDecor').upper,fitting,f)
    } else if (kind==='fridge') {
      if (options.fridge) builtInFridge(layers,bay,plan,f)
      else emptyFridgeBay(layers,bay,f.lower)
    } else if (kind==='storage') {
      if (fitting.mirror) {
        const [mx,mz,w,d]=fitting.mirror
        base.box(mx,mz,80,w,d,970,p.mirror)
        layers.upper.box(mx,mz,1050,w,d,1280,p.mirror)
      }
      for (const ring of rings) {
        if (id.startsWith('dress') || id.startsWith('pantry') || id==='kitchenPantry') {
          const pantry=option==='kitchen'
          const dress=option==='dress' || option==='dress4'
          shelves(layers,ring,id,item[6]==='low',dress?f.shelf:f.rack,
            dress?f.backing:null,item[6])
          if (pantry) pantryContents(layer('displayDecor').upper,ring,item[6]==='low')
        }
        else storage(layers,ring,item[6],f,id,fitting.powderStyle)
      }
    } else if (kind==='counter') {
      rings.forEach(ring=>counter(layers,ring,sinks,fitting,f,plan))
    } else if (kind==='sink' || kind==='hob') {
      const top=counters.find(({item:[,l,t,w,d]})=>l<x && l+w>x && t<z && t+d>z)
      if (kind==='sink') sinkBowl(base,plan,item,top.item[6])
      else if (options.cooktop) electricCooktop(base,plan)
      else gasRange(base,x,z,run(top.rings[0],top.item[6]))
    } else {
      const spec=bathroomSpec(plan,item,faces)
      bathroom(layer,item,spec,kind==='basin'?f.room(spec.room).wall:null)
    }
  }
  const {upper}=layer('overhead')
  const hood=!!plan.installation.cooking?.hood
  // Estimate a 150 mm reveal from the sink windows in the tours. Keep
  // the existing 2400 mm upper limit under the higher penthouse ceiling.
  const special=options.kitchen ? {
    flap:['99','113','152'].includes(plan.key),
    top:Math.min(2400,ceilingHeightFor(plan)-150),strips:[],
  } : null
  if (hood) independentHood(upper,plan,f)
  if (plan.key==='84B' && plan.expanded) {
    towerKitchen(upper,plan,counters,f,special)
  } else if (plan.key==='84C' && special) {
    // The wall steps into the room beyond the short side window.
    // Mount the cabinet on that face, clear of the recessed jamb.
    const wall=counterFaces(plan,faces).filter(r=>r.vertical && r.side===-1)
      .sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0]
    upperRun(upper,f,wall,wall.start,wall.end,special)
  } else if (plan.key==='84A') {
    kitchen84A(upper,plan,counters,f,special)
  } else planKitchen(upper,plan,counters,f,special,hood)
  return special
}
