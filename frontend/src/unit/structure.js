import { airCassette } from './installedClimate.js'
import { clad, cover, crownDrop, crownMolding, isRail, kitchenTiles, skirting } from './roomSurfaces.js'
import { windowProfile } from '../plan/windowLayout.js'
import { windowBay } from './windowBay.js'
import { paint as p, batch } from './geometry.js'
import { doorSpec } from './finishes.js'
import { doorLeaf } from './doorLeaf.js'
import { slidingDoor } from './slidingDoor.js'
import { entryCloser, installedServices } from './installedServices.js'
import { trayCeiling } from './ceiling.js'
import { ceilingHeightFor, ceilingSpace } from '../plan/ceilingLayout.js'
import { furnishedOpening, pantryProjection } from '../plan/paidOptions.js'
import { openingCenter } from '../plan/wallGeometry.js'
import { jambBounds, openingSides } from '../plan/doors.js'
import { bathPanel } from '../plan/bathroomLayout.js'

export const cut = 1050
const cap = '#65594e'

export function openingProfile(o,plan) {
  const length=o.end-o.start
  if (o.kind==='screen') return [0,ceilingHeightFor(plan)]
  if (o.kind==='glass' || o.kind==='grille') return windowProfile(o,plan)
  if (o.kind==='door' && [9550,12500,1710,7655].includes(o.axis)) return [0,2100]
  return [0,(o.kind==='door' && length<800 && !o.paired) || o.axis===3080 || o.axis===1745 ? 2200 : 2300]
}

function portals(layers,plan,f,blockers) {
  const ceiling=ceilingHeightFor(plan)
  const {base,upper} = layers
  const doors = [], windows = []
  for (const opening of plan.geometry.openings) {
    const o=furnishedOpening(plan,opening)
    const {axis,start:a,end:b,depth,kind,vertical,hingeEnd,side} = o
    if (kind==='gap') continue
    const [jambStart,jambEnd]=jambBounds(plan.frame,o)
    const jambDepth=jambEnd-jambStart
    const mid=(a+b)/2
    const [sill,lintel]=openingProfile(o,plan)
    const span=vertical?[jambStart,a,jambDepth,b-a]:[a,jambStart,b-a,jambDepth]
    if (sill) blockers.push([...span,0,sill])
    if (lintel<ceiling) blockers.push([...span,lintel,ceiling])
    const adj=[]
    let interior
    for (const {room,sign,face} of openingSides(plan,o)) {
      adj.push(room)
      if (!interior || interior.room.includes('발코니')) interior={room,side:sign}
      const edge={vertical,axis:face,side:sign,start:a,end:b}
      const {wall,skirt}=f.room(room)
      if (lintel<ceiling) {
        cover(upper,edge,lintel,ceiling-lintel,2,wall)
        crownMolding(upper,edge,ceiling,skirt,lintel)
      }
      if (sill>0) {
        const bottom=skirting(base,edge,skirt)
        cover(base,edge,bottom,Math.min(cut,sill)-bottom,2,wall)
        if (sill>cut) cover(upper,edge,cut,sill-cut,2,wall)
      }
    }
    if (kind==='glass'||kind==='grille') {
      const bay=windowBay(layers,o,plan,f,cut,interior??{side:1})
      if (bay) windows.push(bay)
      continue
    }
    if (kind==='screen') {
      doors.push({...slidingDoor(layers,o,ceiling,cut,f.natural),rooms:adj,at:openingCenter(o)})
      continue
    }
    const head=lintel
    const {paint:door,turning}=doorSpec(o,adj,f)
    const stile=['sheet','doorFilm'].includes(door[1])?[door[0],'stile',door[2]]:door
    const seed=axis+3*a+7*b
    function toBox(t,n,w,d) {
      if (o.paired && side<0) n=2*axis-n-d
      return vertical ? [n,t,d,w] : [t,n,w,d]
    }
    function panel(group,t,n,w,d,y,h,color,radius=0) {
      const [x,z,dx,dz] = toBox(t,n,w,d)
      group.box(x,z,y,dx,dz,h,color,radius)
    }
    const width = b-a
    const panelTop=ceiling-crownDrop
    panel(upper,a,jambStart,width,jambDepth,head,ceiling-head,p.wall)
    if (kind==='cabinet') {
      blockers.push(span)
      const face=axis+depth/2
      panel(base,a,face-19,width,19,0,65,p.dark)
      // Back the reveal so the hallway cupboard never opens into the pantry.
      panel(base,a,face-19,width,7,65,cut-65,p.wood)
      panel(upper,a,face-19,width,7,cut,head-cut,p.wood)
      panel(base,a+2,face-12,width-4,18,65,cut-65,f.cabinet)
      panel(upper,a+2,face-12,width-4,18,cut,panelTop-cut,f.cabinet)
      panel(base,b-28,face+6,7,5,785,248,p.wood)
      base.block(...toBox(a,face-19,width,25))
      continue
    }
    if (o.pantry) {
      const [left,right]=o.pantry.ends
      const face=axis+depth/2+pantryProjection-16
      for (const [from,to] of [[left,a],[b,right]]) {
        const n=Math.ceil((to-from)/565),w=(to-from)/n
        for (let i=0;i<n;i++) {
          panel(base,from+i*w+2,face,w-4,16,65,cut-65,door)
          panel(upper,from+i*w+2,face,w-4,16,cut,panelTop-cut,door)
        }
      }
      panel(upper,a,face,width,16,head-40,panelTop-(head-40),door)
    }
    panel(upper,a,jambStart-12,width,jambDepth+24,head-40,45,door)
    for (const j of [a,b-35]) {
      blockers.push(vertical?[jambStart,j,jambDepth,35]:[j,jambStart,35,jambDepth])
      panel(base,j,jambStart-10,35,jambDepth+20,0,cut,stile)
      panel(upper,j,jambStart-10,35,jambDepth+20,cut,head-cut,stile)
    }
    if (kind==='slide') {
      // Only internal bathroom dividers and appliance recesses retract here.
      panel(base,b-96,axis-26,60,52,0,cut,stile)
      panel(upper,b-96,axis-26,60,52,cut,head-cut,stile)
      base.block(...toBox(b-96,axis-26,60,52))
      blockers.push(toBox(b-96,axis-26,60,52))
      continue
    }
    if (kind==='door' && !o.paired && !o.exterior) {
      // The seal sits just behind the closed leaf, opposite the swing.
      const stop=axis+(side>0?-25:21)
      for (const j of [a+35,b-42]) {
        panel(base,j,stop,7,4,0,cut,p.seam)
        panel(upper,j,stop,7,4,cut,head-cut-40,p.seam)
      }
      panel(upper,a+42,stop,width-84,4,head-49,9,p.seam)
    }
    const hinge = hingeEnd ? b-57 : a+57
    const length = width-102
    const leaf = (group,open,low=false,glass) => {
      if (o.paired) {
        // Two outward-opening leaves share a single jamb and latch.
        const h=low?cut-10:head-55, span=(width-82)/2
        for (const sign of [-1,1]) {
          const pivot=sign>0 ? a+55 : b-55
          const edge=sign>0 ? a+38 : (a+b)/2+3
          const face=o.pantry?axis+depth/2+4:axis
          const t=open ? pivot-17 : edge, n=open ? face : face-17
          const w=open ? 34 : span, d=open ? span : 34
          doorLeaf(group,toBox(t,n,w,d),h,door,{
            direction:open?side:sign,span,seed:seed+sign*29,paired:true,
          })
          panel(group,t-1,n-1,w+2,d+2,10+h-10,11,door)
          const pull=open ? pivot+sign*34-6 : (a+b)/2-sign*48-6
          const offset=open ? face+span-52 : face+34
          if (o.pantry) {
            // The mounting plate stays on the jamb. The arm folds against
            // the back of the closed leaf, hidden from the kitchen.
            for (const y of [185,900,1720,2020]) {
              if (y>=h) continue
              const hinge=(u,v,w,d,dy,height,finish)=>
                panel(group,pivot+sign*u-w/2,face+v,w,d,y+dy,height,finish,2)
              hinge(-17,-72,6,49,0,38,p.lever)
              if (open) {
                hinge(20,20,6,45,0,38,p.lever)
                hinge(-6,-50,16,65,8,22,p.steel)
                hinge(5,13,24,34,9,20,p.leverEdge)
              } else {
                hinge(7,-23,48,6,0,38,p.lever)
                hinge(-4,-55,21,32,8,22,p.leverEdge)
              }
            }
            if (!open) {
              panel(group,pull,face+17,7,3,835,265,p.seam)
              if (sign>0) panel(group,mid-12,face-24,24,7,10,h,p.seam)
            }
            group.block(...toBox(t,n,w,d))
            continue
          }
          const grip=['#938370','satin']
          panel(group,pull,offset,12,12,823,209,grip)
          if (!open && sign>0) panel(group,(a+b)/2-12,axis-24,24,7,10,h,'#938779')
          for (const y of [829,1014]) {
            if (open) panel(group,Math.min(pivot,pull),offset,40,12,y,12,grip)
            else panel(group,pull,axis+15,12,23,y,12,grip)
          }
          group.block(...toBox(t,n,w,d))
        }
        return
      }
      const t = open ? hinge-21 : a+38
      const n = open ? axis+(side<0 ? -length : 0) : axis-21
      const w = open ? 42 : width-76, d = open ? length : 42
      doorLeaf(group,toBox(t,n,w,d),low?cut-10:head-55,door,{
        direction:open?side:hingeEnd?-1:1,span:width-76,seed,turning,glass,
      })
      group.block(...toBox(t,n,w,d))
    }
    if (o.exterior) {
      blockers.push(span)
      // The HDC entry door has a graphite panel and a contrasting lock rail.
      // Exterior equipment-room doors stay fixed without the entry lock.
      const entry=adj.some(r=>r.endsWith('현관'))
      const rail=hingeEnd?a+38:b-218
      const lock=rail+90
      for (const [part,h] of [[upper,head-55],[layers.slice,cut-10]]) {
        panel(part,a+38,axis-21,width-76,42,10,h,['#484846','entryDoor'])
        if (entry) {
          panel(part,rail,axis-23,180,46,10,h,['#242322','entryDoor'])
          panel(part,lock-30,axis-31,60,62,840,Math.min(h-830,412),p.black)
          for (const y of [916,1096]) if (y+18<=h+10)
            panel(part,lock-8,axis-63,16,126,y,18,['#ac896b','satin'],3)
          for (const s of [-74,57])
            panel(part,lock-11,axis+s,22,17,900,Math.min(230,h-890),['#bca088','satin'],5)
        }
      }
      if (entry) {
        if (plan.selection.closer) entryCloser(upper,o,head)
        for (const y of [588,1700])
          panel(upper,hingeEnd?rail+180:a+38,axis-22,width-256,44,y,3,'#292929')
        panel(upper,lock-19,axis-33,38,66,1160,68,'#444546')
      }
      base.block(...toBox(a+38,axis-21,width-76,42))
    }
    else {
      const open = batch(), closed = batch(), openLow = batch(), closedLow = batch()
      const openGlass=turning?batch():null, closedGlass=turning?batch():null
      leaf(open,true,false,openGlass)
      leaf(closed,false,false,closedGlass)
      leaf(openLow,true,true)
      leaf(closedLow,false,true)
      doors.push({open,closed,openLow,closedLow,openGlass,closedGlass,rooms:adj,at:openingCenter(o),
        closedSpan:toBox(a,axis-17,width,34),head})
    }
  }
  return {doors,windows}
}

export function structure(layers,plan,f,faces) {
  const ceiling=ceilingHeightFor(plan)
  const blockers=[]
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
  kitchenTiles(layers,plan,faces,f.splash,cut,o=>openingProfile(o,plan)[0])
  // Use the exact floor-specific wall footprints, including the joined caps.
  for (const solid of plan.geometry.solids) {
    const [x,z,w,d]=solid.box
    slice.box(x,z,0,w,d,cut,p.wall)
    const rail=isRail(plan,solid)
    blockers.push(rail?[x,z,w,d,0,cut+35]:solid.box)
    upper.box(x,z,0,w,d,rail?cut:ceiling,p.wall)
    if (rail) upper.box(x-1,z-1,cut,w+2,d+2,35,p.steel)
    slice.box(x,z,cut,w,d,16,cap)
    base.block(x,z,w,d)
  }
  for (const ring of plan.shafts) {
    base.polygon(ring,0,cut,p.wall)
    slice.polygon(ring,cut,16,cap)
    upper.polygon(ring,cut,ceiling-cut,p.wall)
    const start=base.occluders.length
    base.footprint(ring,cut)
    for (const [[x,,z],[r,,b]] of base.occluders.slice(start)) {
      blockers.push([x,z,r-x,b-z])
      upper.occluders.push([[x,cut,z],[r,ceiling,b]])
    }
  }
  base.occluders.push([[-300,-180,0],[plan.width,0,plan.height]])
  return {...portals(layers,plan,f,blockers),blockers}
}

// Selected ceiling packages replace the corresponding standard lights.
function roomLights(roof,plan,faces) {
  const ceiling=ceilingHeightFor(plan)
  const space=ceilingSpace(plan,plan.installation.air,plan.installation.ceiling)
  for (const r of plan.rooms) {
    const {room,x,y:z,width,height}=r
    if (plan.installation.ceiling.some(o=>o.room===room && !['fan','diffuser','sensor'].includes(o.kind))) continue
    function panel(w,d,cx=x,cz=z) {
      const at=space.place(r,cx,cz,w,d)
      if (!at) return
      roof.box(at.x-w/2,at.z-d/2,ceiling-40,w,d,42,'#d6d6d4',12)
      roof.box(at.x-w/2+14,at.z-d/2+14,ceiling-42,w-28,d-28,6,p.glow)
    }
    if (room.includes('실외기실')) {
      const face=faces.filter(f=>f.room===room && !f.rail).sort((a,b)=>b.end-b.start-a.end+a.start)[0]
      if (!face) continue
      const m=(face.start+face.end)/2
      cover(roof,{...face,start:m-90,end:m+90},1840,225,24,p.trim)
      cover(roof,{...face,start:m-74,end:m+74},1856,193,44,p.glow)
    } else if (room.startsWith('욕실')) {
      const lamp=bathPanel(plan.installation.vanities.find(c=>c.room===room && c.main))
      panel(lamp.w,lamp.d,lamp.x,lamp.z)
    } else if (room==='파우더룸') {
      if (width>height) panel(Math.min(width*.6,1100),98)
      else panel(98,Math.min(height*.6,1100))
    } else if (/발코니|다용도실|팬트리|드레스룸|주방|복도|조리대|수납/.test(room)) {
      const balcony=/발코니|다용도실/.test(room)
      const radius=balcony?140:room.includes('팬트리')?88:75
      const h=balcony?64:14
      const count=Math.max(1,Math.floor(Math.max(width,height)/1250))
      for (let i=0;i<count;i++) {
        const u=(i-(count-1)/2)*1160
        const a=x+(width>height?u:0), b=z+(width>height?0:u)
        const at=space.place(r,a,b,2*radius,2*radius)
        if (!at) continue
        roof.round(at.x,at.z,ceiling-h,radius,h,p.trim)
        roof.round(at.x,at.z,ceiling-h-2,radius*(balcony ? .94 : .75),4,p.glow)
      }
    } else {
      const w=room.endsWith('현관')?320:600
      panel(w,w)
    }
  }
}

export function lights(layer,plan,f,faces) {
  const {roof}=layer('shell')
  installedServices(layer('shell'),plan,faces,f,layer('vanity').upper)
  roomLights(roof,plan,faces)
  if (plan.selection?.air) {
    const ceiling=ceilingHeightFor(plan)
    const {roof:air}=layer('air')
    for (const unit of plan.installation.air) airCassette(air,unit,ceiling,plan.mirrored)
  }
  return trayCeiling(roof,plan,faces,f)
}
