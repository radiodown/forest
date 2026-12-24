import { clad, cover, isRail, kitchenTiles } from './roomSurfaces.js'
import { roomAt } from './movement.js'
import { usesPlanProfile } from './types.js'
import { paint as p, batch } from './geometry.js'
import { installedServices, recessed } from './installedServices.js'
import { furnishedOpening } from '../plan/paidOptions.js'

const ceiling = 2400, cut = 1050
const cap = '#65594e'

// Both expanded kitchens use the PW 12×12.5 opening in A1-1206/1208.
// S1-0103/0104 section B: typical structural sill SL+1230, finished floor SL+120.
const sinkWindow=o=>o.kind==='glass' && o.height===1250 && o.end-o.start===1200
const kitchenSill=1230-120

export function openingProfile(o,expanded=true) {
  const length = o.end-o.start
  if (o.kind==='grille') return [0,2200]
  if (o.kind==='glass') {
    if (!expanded) return [0,ceiling]
    if (o.height>=ceiling) return [0,ceiling]
    if (sinkWindow(o)) return [kitchenSill,kitchenSill+o.height]
    if (o.height) return [2300-o.height,2300]
    if (o.axis===8705) return [0,ceiling]
    if (length>=1700) return [100,2300]
    return [1050,2300]
  }
  if (o.kind==='door' && [9550,12500,1710,7655].includes(o.axis)) return [0,2100]
  return [0,(o.kind==='door' && length<800 && !o.paired) || o.axis===3080 || o.axis===1745 ? 2200 : 2300]
}

function profile(o,plan) {
  if (usesPlanProfile(plan.key) && o.kind==='glass') {
    if (!o.exterior) return [0,2300]
    // The wide window over the 192/197-P sink needs a kitchen sill.
    const kitchen=plan.fittings.some(({item:[kind,x,z,w,d]})=>kind==='counter' &&
      (o.vertical ? o.axis>=x && o.axis<=x+w && o.start<z+d && o.end>z :
        o.axis>=z && o.axis<=z+d && o.start<x+w && o.end>x))
    return [!kitchen && o.end-o.start>=1600?100:1050,2300]
  }
  return openingProfile(o,plan.expanded)
}

// On the 84B east facade the glass runs along Z with handles facing -X.
function sideWindow(layers,axis) {
  function turn(part) {
    return {
      box:(x,z,y,w,d,...rest)=>part.box(2*axis-z-d,x,y,d,w,...rest),
      block:(x,z,w,d)=>part.block(2*axis-z-d,x,d,w),
    }
  }
  return {base:turn(layers.base),upper:turn(layers.upper),slice:turn(layers.slice),glass:turn(layers.glass)}
}

function windowBay({base,upper,slice,glass},o,plan,f) {
  const {expanded}=plan
  const {axis:z,start:x,end,depth,kind} = o
  const w = end-x
  // Only interior balcony glazing provides a walk-through opening.
  const [sill,head] = profile(o,plan)
  const passage = kind==='glass' && sill===0
  // Stack bedroom 1's sliding panels beside the outdoor-unit door so
  // its open leaf cannot obstruct the way to the balcony.
  const openRight = plan.key==='84B' && z===13900
  const panelWidth = passage ? w*.49 : w
  const panelX = openRight ? x : end-panelWidth
  const upgraded=plan.installation?.glazing.some(g=>g.opening===o && g.upgrade)
  const metal = upgraded?'#545552':'#b1b1aa'
  const frameFinish=upgraded?['#807e77','metal']:f.window
  if (sill) {
    base.box(x,z-depth/2,0,w,depth,Math.min(cut,sill),p.wall)
    if (sill>cut) upper.box(x,z-depth/2,cut,w,depth,sill-cut,p.wall)
    const trim=sill>cut ? upper : base
    trim.box(x,z-depth/2-16,sill-18,w,depth+32,22,f.window)
  }
  if (head<ceiling) upper.box(x,z-depth/2,head,w,depth,ceiling-head,p.wall)
  if (passage) glass.box(panelX,z-6,0,panelWidth,12,head,p.mirror)
  const divs = upgraded && !passage?[x,x+w/2,end]:w>=3000 && !passage ? [x,x+w*.245,x+w*.755,end] : [x,x+w/2,end]
  const frame = (group,from,to) => {
    if (to<=from) return
    if (!passage) group.box(x,z-10,from,w,20,to-from,p.glass)
    for (const u of divs) {
      const a = u===x ? x : u===end ? end-54 : u-26
      if (upgraded) {
        const edge=u===end?end-82:u===x?x:u-41
        group.box(edge,z-44,from,82,88,to-from,frameFinish)
        group.box(edge+7,z-47,from,68,94,to-from,metal)
        group.box(edge+12,z-48,from,58,96,to-from,frameFinish)
      } else {
        group.box(a,z-64,from,54,128,to-from,f.window)
        group.box(a+21,z-68,from,8,136,to-from,metal)
      }
    }
    if (kind==='grille') for (let y=from;y<to;y+=95)
      group.box(x,z-55,y,w,110,20,metal)
  }
  if (upgraded) {
    base.box(x,z-44,sill,w,88,61,frameFinish)
    upper.box(x,z-44,head-62,w,88,62,frameFinish)
    for (const sign of [-1,1]) {
      const u=x+w/2-14
      upper.box(u,z+sign*49-6,1060,28,12,190,metal,4)
      upper.box(u+6,z+sign*74-26,1190,16,52,21,p.steel,3)
      upper.box(u+6,z+sign*98-8,1080,16,16,126,p.steel,3)
    }
  }
  frame(base,sill,cut)
  frame(upper,Math.max(cut,sill),head)
  if (expanded && sinkWindow(o)) {
    // The sill, rails and handles sit in the clear gap above the sink.
    upper.box(x-18,z+depth/2,sill-28,w+36,76,28,f.top,4)
    for (const edge of [x,end-7]) upper.box(edge,z+55,sill+48,7,28,head-sill-100,metal)
    for (const edge of [x+20,end-28]) {
      upper.box(edge,z+81,sill+446,12,27,148,p.steel,5)
      upper.box(edge,z+106,sill+447,12,18,142,'#746f68',5)
    }
    for (const y of [sill+51,head-68]) upper.box(x+44,z+69,y,w-88,10,9,metal)
  } else if (kind==='glass' && !passage && !upgraded) {
    // Expanded living and bedroom sashes have different inside grips.
    // The side-window adapter maps positive local Z to negative plan X.
    const mid=(x+end)/2
    for (const direction of [-1,1]) {
      const n=z+direction*(depth/2+4)
      const room=o.vertical?roomAt(plan,n,mid):roomAt(plan,mid,n)
      if (room!=='거실' && !room?.startsWith('침실 ')) continue
      const sign=o.vertical?-direction:direction
      const length=room==='거실'?247:168
      const y=Math.max(1085,sill+265)
      for (const u of [x+27,end-27]) {
        upper.box(u-16,z+sign*71-8,y-18,32,16,length+36,f.window,4)
        for (const h of [y,y+length-22])
          upper.box(u-10,z+sign*93-20,h,20,40,22,p.steel,4)
        upper.box(u-11,z+sign*113-10,y-3,22,20,length+6,p.steel,6)
        upper.box(u-7,z+sign*124-2,y+10,14,4,length-20,'#716d65',2)
      }
      break
    }
  }
  if (!passage) (sill>=cut ? upper : base).box(x,z-80,sill,w,160,55,f.window)
  upper.box(x,z-80,head-65,w,160,65,f.window)
  slice.box(x,z-48,cut,w,96,13,'#92acae')
  if (passage) base.box(x,z-83,0,w,166,14,metal)
  base.block(panelX,z-depth/2,panelWidth,depth)
}

function portals(layers,plan,f) {
  const {base,upper} = layers
  const doors = []
  for (const opening of plan.geometry.openings) {
    const o=furnishedOpening(plan,opening)
    const {axis,start:a,end:b,depth,kind,vertical,hingeEnd,side} = o
    if (kind==='gap') continue
    const mid=(a+b)/2
    const [sill,lintel]=profile(o,plan)
    const adj=[]
    for (const sign of [-1,1]) {
      const face=axis+sign*depth/2
      const room=vertical?roomAt(plan,face+sign*3,mid):roomAt(plan,mid,face+sign*3)
      if (!room) continue
      adj.push(room)
      const edge={vertical,axis:face,side:sign,start:a,end:b}
      const {wall,skirt}=f.room(room)
      if (lintel<ceiling) cover(upper,edge,lintel,ceiling-lintel,2,wall)
      if (sill>0) {
        cover(base,edge,0,Math.min(cut,sill),2,wall)
        if (sill>cut) cover(upper,edge,cut,sill-cut,2,wall)
        if (skirt) cover(base,edge,0,65,11,skirt)
      }
    }
    if (kind==='glass'||kind==='grille') {
      windowBay(vertical?sideWindow(layers,axis):layers,o,plan,f)
      continue
    }
    const head=lintel
    const door=o.pantry?f.tall:kind==='screen'?['#d4d1c9','metal']:adj.some(r=>/팬트리|창고/.test(r))?f.pantry:
      adj.some(r=>/드레스룸/.test(r))?f.cabinet:f.trim
    const entrance = usesPlanProfile(plan.key) ? o.exterior : plan.key==='84B' ? vertical && axis===1745 : axis===3080
    function toBox(t,n,w,d) {
      if (o.paired && side<0) n=2*axis-n-d
      return vertical ? [n,t,d,w] : [t,n,w,d]
    }
    function panel(group,t,n,w,d,y,h,color) {
      const [x,z,dx,dz] = toBox(t,n,w,d)
      group.box(x,z,y,dx,dz,h,color)
    }
    const width = b-a
    if (kind==='cabinet') {
      const face=axis+depth/2
      panel(base,a,face-19,width,19,0,65,p.dark)
      panel(base,a+2,face-12,width-4,18,65,cut-65,f.cabinet)
      panel(upper,a+2,face-12,width-4,18,cut,ceiling-cut-12,f.cabinet)
      panel(base,b-28,face+6,7,5,785,248,p.wood)
      base.block(...toBox(a,face-19,width,25))
      continue
    }
    if (o.pantry) {
      const [left,right]=o.pantry.ends
      const face=axis+depth/2+5
      for (const [from,to] of [[left,a],[b,right]]) {
        const n=Math.ceil((to-from)/565),w=(to-from)/n
        for (let i=0;i<n;i++) {
          panel(base,from+i*w+2,face,w-4,16,65,cut-65,door)
          panel(upper,from+i*w+2,face,w-4,16,cut,ceiling-cut-12,door)
        }
      }
      panel(upper,a,face,width,16,head-40,ceiling-head+28,door)
    }
    panel(upper,a,axis-depth/2,width,depth,head,ceiling-head,p.wall)
    panel(upper,a,axis-depth/2-12,width,depth+24,head-40,45,door)
    for (const j of [a,b-35]) {
      panel(base,j,axis-depth/2-10,35,depth+20,0,cut,door)
      panel(upper,j,axis-depth/2-10,35,depth+20,cut,head-cut,door)
    }
    if (kind==='slide') {
      // The storage sliders are shown retracted into the jamb.
      panel(base,b-96,axis-26,60,52,0,cut,door)
      panel(upper,b-96,axis-26,60,52,cut,head-cut,door)
      base.block(...toBox(b-96,axis-26,60,52))
      continue
    }
    if (kind==='screen') {
      panel(base,a,axis-52,width,104,13,8,door)
      for (const offset of o.panels===1?[0]:[-32,0,32]) panel(base,a,axis+offset-4,width,8,21,5,p.seam)
    }
    const hinge = hingeEnd ? b-57 : a+57
    const length = width-102
    const leaf = (group,open,low=false,glass) => {
      if (kind==='screen') {
        if (o.panels===1) {
          const h=low?cut-28:head-70
          const t=open?b-77:a+35, span=open?38:width-70
          if (glass && !open) panel(glass,t+22,axis-4,span-44,8,44,h-36,p.glass)
          for (const edge of [t,t+span-22]) panel(group,edge,axis-13,22,26,26,h,door)
          panel(group,t,axis-13,span,26,26+h-22,22,low?'#577e90':door)
          panel(group,t,axis-13,span,26,26,22,door)
          panel(group,t+9,axis-48,15,34,780,low?238:425,p.dark)
          group.block(...toBox(t,axis-29,span,58))
          return
        }
        // Three leaves run on parallel tracks. Keep the stacked jamb
        // solid for walking and vary the opening with the same E control.
        const span=(width-70)/3, h=low?cut-28:head-70
        for (let i=0;i<3;i++) {
          const t=a+35+(open?2:i)*span, n=axis+32*(i-1)
          if (glass) panel(glass,t+22,n-4,span-44,8,44,h-36,p.glass)
          for (const edge of [t,t+span-22]) panel(group,edge,n-13,22,26,26,h,door)
          for (const y of [26,911]) panel(group,t,n-13,span,26,y,22,door)
          panel(group,t,n-13,span,26,26+h-22,22,low?'#577e90':door)
          if (!i) panel(group,t+9,n-45,15,34,780,low?238:425,p.dark)
        }
        group.block(...toBox(a+35+(open?2*span:0),axis-48,open?span:3*span,96))
        return
      }
      if (o.paired) {
        // Two outward-opening leaves share a single jamb and latch.
        const h=low?cut-10:head-55, span=(width-82)/2
        for (const sign of [-1,1]) {
          const pivot=sign>0 ? a+55 : b-55
          const edge=sign>0 ? a+38 : (a+b)/2+3
          const face=o.pantry?axis+depth/2+4:axis
          const t=open ? pivot-17 : edge, n=open ? face : face-17
          const w=open ? 34 : span, d=open ? span : 34
          panel(group,t,n,w,d,10,h,door)
          panel(group,t-1,n-1,w+2,d+2,10+h-10,10,door)
          const pull=open ? pivot+sign*34-6 : (a+b)/2-sign*48-6
          const offset=open ? face+span-52 : face+34
          if (o.pantry) {
            // A concealed edge pull and small hinge plates on the inside.
            if (open) for (const y of [185,900,1720,2020]) {
              if (y<h) panel(group,pivot+sign*18-3,face+30,6,52,y,38,p.steel)
            }
            else panel(group,pull,face+17,7,3,835,265,p.seam)
            group.block(...toBox(t,n,w,d))
            continue
          }
          panel(group,pull,offset,12,12,823,209,p.dark)
          if (!open && sign>0) panel(group,(a+b)/2-12,axis-24,24,7,10,h,'#938779')
          for (const y of [829,1014]) {
            if (open) panel(group,Math.min(pivot,pull),offset,40,12,y,12,p.dark)
            else panel(group,pull,axis+15,12,23,y,12,p.dark)
          }
          group.block(...toBox(t,n,w,d))
        }
        return
      }
      const t = open ? hinge-21 : a+38
      const n = open ? axis+(side<0 ? -length : 0) : axis-21
      const w = open ? 42 : width-76, d = open ? length : 42
      panel(group,t,n,w,d,10,low?cut-10:head-55,entrance ? '#6f665e' : door)
      const lock = hingeEnd ? a+155 : b-155
      const tip = side*(length-125)
      if (entrance && !low) {
        panel(group,lock-22,axis-40,70,80,875,347,p.black)
        panel(group,lock-11,axis-42,48,84,1040,152,'#45484b')
        panel(group,lock-6,axis-43,36,86,1160,4,p.steel)
      }
      if (open) {
        panel(group,hinge-75,axis+tip,150,29,935,26,p.black)
        for (const s of [-72,56]) panel(group,hinge+s,axis+tip-(side>0?113:0),16,135,934,25,p.black)
      } else {
        panel(group,lock,axis-75,29,150,935,26,p.black)
        for (const s of [-72,56]) panel(group,lock-(hingeEnd?0:112),axis+s,135,16,935,25,p.black)
      }
      group.block(...toBox(t,n,w,d))
    }
    if (entrance) {
      leaf(upper,false)
      panel(layers.slice,a,axis-21,width,42,0,cut,p.dark)
    }
    else {
      const open = batch(), closed = batch(), openLow = batch(), closedLow = batch()
      const openGlass=kind==='screen'?batch():null, closedGlass=kind==='screen'?batch():null
      leaf(open,true,false,openGlass)
      leaf(closed,false,false,closedGlass)
      leaf(openLow,true,true)
      leaf(closedLow,false,true)
      doors.push({open,closed,openLow,closedLow,openGlass,closedGlass,rooms:adj,at:vertical?[axis,mid]:[mid,axis]})
    }
  }
  return doors
}

export function structure(layers,plan,f,faces) {
  const {base,upper,slice} = layers
  base.polygon(plan.frame.points,-180,178,'#857467')
  base.polygon(plan.frame.points,-2,2,f.wood)
  for (const {room,rings,tiled} of plan.rooms) {
    const finish=f.room(room)
    for (const ring of rings) {
      if (tiled) base.polygon(ring,2,0,finish.floor)
      if (finish.ceiling!==f.ceiling) layers.roof.polygon(ring,ceiling-1,1,finish.ceiling)
    }
  }
  clad(layers,faces,f,cut,ceiling)
  kitchenTiles(layers,plan,faces,f.splash,cut,o=>profile(o,plan)[0])
  // Use the exact floor-specific wall footprints, including the joined caps.
  for (const solid of plan.geometry.solids) {
    const [x,z,w,d]=solid.box
    slice.box(x,z,0,w,d,cut,p.wall)
    const rail=isRail(plan,solid)
    upper.box(x,z,0,w,d,rail?cut:ceiling,p.wall)
    if (rail) upper.box(x,z,cut,w,d,35,p.steel)
    slice.box(x,z,cut,w,d,16,cap)
    base.block(x,z,w,d)
  }
  for (const ring of plan.shafts) {
    base.polygon(ring,0,cut,p.wall)
    slice.polygon(ring,cut,16,cap)
    upper.polygon(ring,cut,ceiling-cut,p.wall)
    base.footprint(ring,cut)
  }
  base.occluders.push([[-300,-180,0],[plan.width,0,plan.height]])
  return portals(layers,plan,f)
}

// Selected ceiling packages replace the corresponding standard lights.
function roomLights(roof,plan,faces,flat) {
  for (const {room,x,y:z,width,height} of plan.rooms) {
    if (plan.installation.ceiling.some(o=>o.room===room && !['fan','diffuser'].includes(o.kind))) continue
    function panel(w,d,dx=0) {
      const group=room==='거실'?flat:roof
      group.box(x+dx-w/2,z-d/2,2360,w,d,42,'#d6d6d4',12)
      group.box(x+dx-w/2+14,z-d/2+14,2358,w-28,d-28,6,p.glow)
    }
    if (room==='거실' && plan.key!=='63') {
      const count=plan.key==='99'||plan.spec?.terraces||plan.key==='113'?3:2
      for (let i=0;i<count;i++) panel(480,675,(i-(count-1)/2)*580)
    } else if (room.includes('실외기실')) {
      const face=faces.filter(f=>f.room===room && !f.rail).sort((a,b)=>b.end-b.start-a.end+a.start)[0]
      if (!face) continue
      const m=(face.start+face.end)/2
      cover(roof,{...face,start:m-90,end:m+90},1840,225,24,p.trim)
      cover(roof,{...face,start:m-74,end:m+74},1856,193,44,p.glow)
    } else if (room.startsWith('욕실') || room==='파우더룸') {
      if (width>height) panel(Math.min(width*.6,1100),98)
      else panel(98,Math.min(height*.6,1100))
    } else if (/발코니|다용도실|팬트리|드레스룸|주방|복도|조리대|수납/.test(room)) {
      const balcony=/발코니|다용도실/.test(room)
      const r=balcony?140:room.includes('팬트리')?88:75
      const h=balcony?64:14
      const count=Math.max(1,Math.floor(Math.max(width,height)/1250))
      for (let i=0;i<count;i++) {
        const u=(i-(count-1)/2)*1160
        const a=x+(width>height?u:0), b=z+(width>height?0:u)
        if (u && roomAt(plan,a,b)!==room) continue
        roof.round(a,b,ceiling-h,r,h,p.trim)
        roof.round(a,b,ceiling-h-2,r*(balcony ? .94 : .75),4,p.glow)
      }
    } else {
      const w=room.endsWith('현관')?320:600
      panel(w,w)
    }
  }
}

export function lights(layer,plan,f,faces) {
  const {roof}=layer('shell')
  const flat=plan.key==='84A'?layer('flat').roof:roof
  const recesses=plan.installation.ceiling.filter(l=>l.kind==='cove').map(recessed)
  flat.polygon(plan.frame.points,ceiling,120,f.ceiling,null,recesses)
  installedServices(layer('shell'),plan,faces,f)
  roomLights(roof,plan,faces,flat)
  roof.occluders.push([[-300,ceiling,-200],[plan.width+200,ceiling+120,plan.height+200]])
  if (plan.selection?.air) {
    const {roof:air}=layer('air')
    for (const {x,z,model} of plan.installation.air) {
      const front=z-152
      const width=model.includes('K2')?760:1040
      air.box(x-width/2,front,2348,width,304,54,p.trim,12)
      const premium=model.endsWith('UP')
      air.box(x-width/2+44,front+48,2345,width-88,91,4,premium?'#383939':'#565c5c')
      air.box(x-width/2+52,front+195,2344,width-104,38,6,p.frame)
      if (premium) air.box(x-width/2+58,front+201,2342,width-116,25,5,p.steel)
      if (Number(plan.selection.air[0])%2) air.round(x+width/2-65,front+260,2341,9,8,'#75a89d')
      for (let i=0;i<4;i++) air.box(x-width/2+52,front+55+i*20,2343,width-104,6,6,p.frame)
    }
  }
  if (plan.key!=='84A') return
  const front = plan.expanded ? 10050 : 8540
  const {box} = layer('ceiling').roof
  box(-100,-100,2510,14600,10600,120,p.trim)
  const left=6710, right=9790, rear=6875, near=front-405
  box(-100,-100,2400,left+100,10600,112,p.trim)
  box(right,-100,2400,14500-right,10600,112,p.trim)
  box(left,-100,2400,right-left,rear+100,112,p.trim)
  box(left,near,2400,right-left,10500-near,112,p.trim)
  for (const x of [left,right-20]) box(x,rear,2410,20,near-rear,50,p.glow)
  for (const z of [rear,near-20]) box(left,z,2410,right-left,20,50,p.glow)
  for (const x of [6165,10300]) box(x,6510,2388,26,front-6510,14,p.glow)
  if (!plan.selection?.air) {
    const air = layer('air').roof
    air.box(7480,front-377,2368,1540,304,34,p.trim,16)
    air.box(7540,front-264,2367,1420,97,4,'#55524c')
    for (let i=0;i<4;i++) air.box(7540,front-258+i*24,2363,1420,8,7,'#efede8')
  }
  for (const x of [6580,9950]) for (const z of [6850,front-400]) {
    const fixture=layer('ceiling').roof
    fixture.round(x,z,2393,61,8,p.frame)
    fixture.round(x,z,2391,48,4,p.glow)
  }
}
