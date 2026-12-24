import { electricCooktop, gasRange, sinkBowl } from './appliances.js'
import { optionSource } from '../plan/optionsCatalog.js'
import { paint as p } from './geometry.js'
import { bathroom, bathroomSpec } from './bathroom.js'
import { openingProfile } from './structure.js'
import { fixtureGroup } from './options.js'
import { hasShowroom } from './types.js'
import { kitchenDisplay, pantryContents } from './kitchenDisplay.js'

import { bounds as envelope, cabinetRun } from '../plan/optionLayout.js'
import { builtInFridge, dishwasherFront, independentHood } from './installedKitchen.js'

// Local u runs along the cabinet, v from its back towards the aisle.
function run(points,direction) {
  const spec=cabinetRun(points,direction)
  const {front,vertical,depth}=spec
  const [x,z]=envelope(points)
  function box(layer,u,v,y,a,b,...rest) {
    if (front==='left' || front==='up') v=depth-v-b
    if (vertical) layer.box(x+v,z+u,y,b,a,...rest)
    else layer.box(x+u,z+v,y,a,b,...rest)
  }
  return {...spec,box}
}

function storage({base,upper},points,front,f,id,powderStyle) {
  const {box,length,depth}=run(points,front)
  const number = Math.max(2,Math.round(length/468))
  const powder=id.startsWith('powder')
  const finish=id==='tall'?f.tall:f.cabinet
  const unit = length/number
  base.footprint(points,1050)
  if (powder && powderStyle) {
    const standing=powderStyle==='standing'
    const height=standing?870:735
    box(base,0,0,height,length,depth,32,f.natural)
    if (standing) {
      for (const u of [0,unit]) for (const y of [58,328,598])
        box(base,u+3,0,y,unit-6,depth-9,262,finish)
      if (number>2) box(base,2*unit,0,58,length-2*unit,depth-9,802,finish)
    } else {
      for (const u of [0,length-28]) box(base,u,0,0,28,depth,height,finish)
      box(base,28,0,height-126,length-56,depth-10,122,finish)
      const stool=Math.min(340,length-110)
      box(base,(length-stool)/2,Math.max(8,depth-stool-8),396,stool,stool,42,p.ivory,14)
      for (const u of [(length-stool)/2+24,(length+stool)/2-54]) {
        for (const v of [Math.max(12,depth-stool+16),depth-65]) box(base,u,v,0,30,30,396,finish)
      }
    }
    box(upper,0,0,height+34,length,22,1275,p.frame)
    box(upper,18,22,height+52,length-36,5,1239,p.mirror)
    return
  }
  for (const [layer,y,h] of [[base,61,990],[upper,1051,1310]]) {
    if (powder && layer===upper) continue
    const height=powder?751:h
    layer.polygon(points,y,height,'#b4aba0')
    for (let i=0;i<number;i++) {
      box(layer,i*unit+3,depth-2,y,unit-6,3,height,finish)
    }
  }
  base.polygon(points,2,59,p.dark)
  if (powder) {
    base.polygon(points,812,32,f.natural)
    box(upper,0,0,875,length,22,1300,p.frame)
    box(upper,18,22,893,length-36,5,1264,p.mirror)
    return
  }
  // Recessed handles and a thin shadow line between cabinet doors.
  for (let i=1;i<number;i+=2) {
    box(base,i*unit-6,depth,725,12,3,293,p.wood)
  }
}

function counter({base},points,sinks,front,f,dishwasher,model) {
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
  const {box,length,depth}=run(points,front)
  box(base,0,depth-1,82,length,3,788,'#948b81')
  const runs=dishwasher?[[0,dishwasher.offset],[dishwasher.offset+dishwasher.width,length]]:[[0,length]]
  for (const [start,end] of runs) {
    if (end-start<12) continue
    const n=Math.max(1,Math.round((end-start)/542)),span=(end-start)/n
    for (let i=0;i<n;i++) {
      box(base,start+i*span+3,depth,82,span-6,5,511,f.lowerDoor,2)
      box(base,start+i*span+3,depth,603,span-6,5,240,f.lowerDoor,2)
    }
  }
  if (dishwasher) dishwasherFront(box,base,depth,dishwasher,f.lowerDoor,model)
}

// The side run turns through 90 degrees. Keep the drawer lines and the
// bottom rail continuous on each side of the hood and the sink window.
function upperRun(f,{box},x,z,length,side,hood=false,special) {
  function slab(u,v,y,w,d,h,paint,r=0) {
    if (side) box(x+v,z+u,y,d,w,h,paint,r)
    else box(x+u,z+v,y,w,d,h,paint,r)
  }
  const count=Math.max(1,Math.round(length/(special?.flap?990:465)))
  const span=length/count
  const bottom=hood?1615:1470
  slab(0,0,bottom,length,341,2380-bottom,f.upper)
  slab(0,341,bottom,length,2,2380-bottom,'#928c82')
  slab(0,0,2380,length,357,20,p.frame)
  for (let i=0;i<count;i++) {
    if (special?.flap) {
      slab(i*span+2,342,bottom+6,span-4,22,2368-bottom,'#403733')
      slab(i*span+17,361,bottom+22,span-34,5,2336-bottom,f.upperDoor)
      slab(i*span+18,366,bottom+62,span-36,2,6,p.steel)
    } else slab(i*span+2,342,bottom+6,span-4,22,2368-bottom,f.upperDoor,3)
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
    if (special) {
      slab(0,326,bottom-24,length,20,8,['#ffe7bc','light'])
      slab(0,24,2376,length,315,7,p.glow)
    }
  }
}

function showroomKitchen(layer,plan,f,special) {
  const {upper} = layer('overhead')
  const counters=plan.fittings.filter(f=>f.item[0]==='counter')
  const wall=counters[plan.expanded?1:0].rings[0]
  const [,,hobZ]=plan.fittings.find(f=>f.item[0]==='hob').item
  const side=Math.max(...wall.filter(([x])=>x<7100).map(([x])=>x))
  const [left,back,width]=envelope(counters[0].rings[0])
  const start=plan.expanded ? back+368 : back
  const end=plan.expanded ? 3000 : 5160
  if (plan.expanded) {
    const [,sinkX]=plan.fittings.find(f=>f.item[0]==='sink').item
    const window=plan.geometry.openings.find(o=>o.kind==='glass' && o.axis===100 && o.start<sinkX && o.end>sinkX)
    const gap=window.end-window.start
    const [,head]=openingProfile(window)
    for (const [a,b] of [[left,window.start-20],[window.end+20,left+width]]) {
      upperRun(f,upper,a,back,b-a,false,false,special)
    }
    upper.box(window.start-20,back,head,gap+40,71,2400-head,p.frame)
    const decor=layer('kitchenDecor')
    for (let j=0;j<5;j++) decor.upper.box(window.start-8,back+26,head-500+99*j,gap+16,34,84,'#dbd7cf',4,[.2,0,0])
    decor.base.box(9080,304,908,281,62,405,p.wood,14,[.22,0,0])
    for (let i=0;i<3;i++) {
      const x=7560+88*i
      decor.base.round(x,497,910,38,149,p.dark)
      decor.base.round(x,497,1059,39,21,p.wood)
    }
    kitchenPartition(layer('partition'))
  }
  const hood=800
  upperRun(f,upper,side,start,hobZ-hood/2-start,true,false,special)
  if (!special) upperRun(f,upper,side,hobZ-hood/2,hood,true,true)
  upperRun(f,upper,side,hobZ+hood/2,end-hobZ-hood/2,true,false,special)
  // Finish the exposed end facing the dining area in the same veneer as the fronts.
  upper.box(side,end,1452,364,16,928,f.upper,3)
}

// Fit each wall run to the same direction as its drawers. Split at every
// opening, leaving the sink window clear, and centre the hood on the hob.
function planKitchen(upper,plan,counters,f,special,standalone) {
  const [,hx,hz,angle]=plan.fittings.find(f=>f.item[0]==='hob').item
  let hood=false
  for (const {item,rings:[points]} of counters) {
    if (item[5]!=='wall') continue
    const {box,start,length,vertical,back}=run(points,item[6])
    const [x,z,w,d]=envelope(points)
    const hasHob=hx>x && hx<x+w && hz>z && hz<z+d
    const center=vertical?hz:hx
    const openings=plan.geometry.openings.filter(o=>o.vertical===vertical && Math.abs(o.axis-back)<300)
    const breaks=openings.map(o=>[o.start-20,o.end+20])
    if (hasHob) breaks.push([center-380,center+380])
    const local={box:(...args)=>box(upper,...args)}
    let cursor=start
    for (const [a,b] of [...breaks.sort(([a],[b])=>a-b),[start+length,Infinity]]) {
      if (cursor>=start+length) break
      const end=Math.min(start+length,a)
      if (end-cursor>=100) upperRun(f,local,cursor-start,0,end-cursor,false,false,special)
      cursor=Math.max(cursor,b)
    }
    if (!standalone && hasHob && !openings.some(o=>o.start<center+380 && o.end>center-380)) {
      const a=Math.max(start,center-380), b=Math.min(start+length,center+380)
      upperRun(f,local,a-start,0,b-a,false,true)
      hood=true
    }
  }
  if (!hood && !standalone) {
    // A peninsula has no backing wall for a row of doors.
    const w=angle?540:760,d=angle?760:540
    upper.box(hx-170,hz-145,1630,340,290,770,f.hood)
    upper.box(hx-w/2,hz-d/2,1550,w,d,80,f.hood,8)
    upper.box(hx-w/2+16,hz-d/2+16,1546,w-32,d-32,4,p.black)
    upper.box(hx-200,hz-15,1542,400,30,4,p.glow)
  }
}

// The open bay runs along the bathroom wall in 84A and the pantry wall in
// 84B. Only the two sides occupy the floor. Door splits and heights are
// illustrative because the plan locates the opening in plan view only.
function fridgeCabinet({base,upper},{vertical,sides,opening,reverse},finish) {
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

// Optional display appliances in the 84A expanded showroom only.
function refrigerators({base,upper},[x,z,depth,length]) {
  const w=(length-54)/2
  for (let i=0;i<2;i++) {
    const t=z+18+i*(w+18)
    const steel=i?'#b7b9b8':'#d5d1c9'
    base.block(x,t,depth-20,w)
    base.box(x+35,t,10,depth-55,w,1040,p.dark)
    upper.box(x+35,t,1050,depth-55,w,823,p.dark)
    for (const side of [0,1]) {
      const a=t+side*w/2+3
      base.box(x,a,55,35,w/2-6,680,steel,7)
      base.box(x,a,753,35,w/2-6,297,steel)
      upper.box(x,a,1050,35,w/2-6,823,steel)
    }
    if (!i) upper.box(x-3,t+w*.57,1380,6,175,40,'#555553',3)
  }
}

function kitchenPartition({base,upper}) {
  const {box}=base
  for (const x of [6240,6333,6422]) {
    box(x,3072,0,78,295,1050,'#e2dacb')
    upper.box(x,3072,1050,78,295,1270,'#e2dacb')
  }
}

// Open system shelving. The short return in pantry 3 stops under its window.
// Only the actual boards shade the floor. The aisle ends at the shelf edge.
function shelves({base,upper},points,id,low,board,backing,front) {
  const [x,z,w,d]=envelope(points)
  const dressing=id.startsWith('dress'), alongZ=d>w
  const length=alongZ?d:w, depth=alongZ?w:d
  const columns=Math.max(1,Math.round(length/(dressing?850:605)))
  const span=(length-32)/columns
  const trim='#e5dfd4'
  const height=low?930:2200
  const layers=low?[142,530,930]:dressing?[135,1900,2200]:[135,515,905,1330,1760,2200]
  const box=(layer,u,v,y,a,b,h,color)=>alongZ
    ? layer.box(x+v,z+u,y,b,a,h,color)
    : layer.box(x+u,z+v,y,a,b,h,color)
  base.footprint(points)
  if (backing) {
    const light=front==='left'||front==='up'?44:depth-60
    for (const y of [1875,2176]) box(upper,24,light,y,length-48,16,10,['#ffe4af','light'])
    const back=front==='left'||front==='up'?depth-12:0
    box(base,0,back,0,length,12,1050,backing)
    box(upper,0,back,1050,length,12,1190,backing)
  }
  for (const y of layers) {
    const layer=y<1050?base:upper
    layer.polygon(points,y,26,board)
    for (let i=0;i<columns;i++)
      box(layer,28+i*span,30,y-13,span-24,depth-60,13,trim)
  }
  for (let i=0;i<=columns;i++) {
    const u=i*span+4
    for (const v of [17,depth-41]) {
      box(base,u,v,4,24,24,Math.min(height,1050)-4,trim)
      if (!low) box(upper,u,v,1050,24,24,height-1050,trim)
      box(base,u-2,v-2,0,28,28,19,p.steel)
    }
    for (const y of layers) box(y<1050?base:upper,u+2,17,y-19,20,depth-34,19,p.steel)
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
        if (alongZ) layer.rod(x+w/2,z+u,y,x+w/2,z+u+span,y,14,p.steel)
        else layer.rod(x+u,z+d/2,y,x+u+span,z+d/2,y,14,p.steel)
        for (const t of [u,u+span-14]) box(layer,t,19,y-11,14,depth-38,22,trim)
      }
    }
  }
}

function condenser({base}) {
  base.box(13690,8960,48,416,958,793,p.trim,32)
  base.block(13690,8960,416,958)
  base.oval(13687,9440,450,22,654,654,'#908e85')
  for (let i=-7;i<=7;i++) {
    const length=Math.sqrt(315**2-(i*42)**2)
    base.box(13665,9440-length,450+i*42,13,2*length,9,p.frame)
  }
  for (const z of [9110,9690]) base.box(13740,z,0,326,76,61,p.seam)
}

export function fittings(layer,plan,f) {
  const showroom=hasShowroom(plan.key)
  const options=plan.selection??{}
  const powderStyle=plan.expanded && optionSource(plan.typeId)?.powderPage
    ? options.powder??'seated' : undefined
  const sinks=plan.fittings.filter(f=>f.item[0]==='sink').map(f=>f.item)
  const counters=plan.fittings.filter(f=>f.item[0]==='counter')
  for (const fitting of plan.fittings) {
    const {item,rings,bay,option,display}=fitting
    if (item[0]==='washer' && !showroom) continue
    const id = fixtureGroup(item)
    const layers = layer(id)
    const {base} = layers, {box,oval} = base
    const [kind,x,z] = item
    if (fitting.dressCase) {
      // 113 powder layout: a glass display on the wall opposite the vanity.
      const {box,length,depth}=run(rings[0],item[6])
      base.footprint(rings[0])
      box(base,0,0,45,length,depth,690,f.shelf)
      box(base,0,0,735,length,depth,25,f.top)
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
      fridgeCabinet(layers,bay,f.lower)
      if (options.fridge) builtInFridge(layers,bay,plan.installation.fridge,f)
      else if (showroom && plan.expanded) refrigerators(layer('appliances'),bay.opening)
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
          shelves(layers,ring,id,item[6]==='low',dress?f.shelf:pantry?f.pantry:f.trim,
            dress?f.backing:null,item[6])
          if (pantry) pantryContents(layer('displayDecor').upper,ring,item[6]==='low')
        }
        else storage(layers,ring,item[6],f,id,id==='powder'?powderStyle:undefined)
      }
    } else if (kind==='counter') {
      const machine=plan.installation?.dishwasher
      rings.forEach(ring=>counter(layers,ring,sinks,item[6],f,machine?.counter===fitting?machine:null,options.dishwasher))
    } else if (kind==='sink' || kind==='hob') {
      const top=counters.find(({item:[,l,t,w,d]})=>l<x && l+w>x && t<z && t+d>z)
      if (kind==='sink') sinkBowl(base,plan,item,top.item[6])
      else if (options.cooktop) electricCooktop(base,x,z,run(top.rings[0],top.item[6]),options.cooktop)
      else gasRange(base,x,z,run(top.rings[0],top.item[6]))
    } else if (kind==='washer') {
      box(x-320,z-355,0,675,710,938,p.trim,28)
      oval(x-318,z,403,41,492,492,p.steel)
      oval(x-332,z,403,46,425,425,p.black)
      box(x-330,z-300,715,10,600,145,p.frame)
      base.block(x-355,z-355,710,710)
    } else bathroom(layer,item,showroom,bathroomSpec(plan,item))
  }
  const special=options.kitchen && (!plan.spec?.terraces || plan.key==='152')
  const hood=options.hood || (special && !plan.spec?.terraces)
  const style=special?{flap:['99','113','152'].includes(plan.key)}:null
  if (hood) independentHood(layer('overhead').upper,plan,f)
  if (showroom) {
    showroomKitchen(layer,plan,f,style)
    if (!options.air) condenser(layer('air'))
  } else planKitchen(layer('overhead').upper,plan,counters,f,style,hood)
}
