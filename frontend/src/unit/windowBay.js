import { Color, Float32BufferAttribute } from 'three'
import { sashDividers, windowProfile } from '../plan/windowLayout.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { alongWall, batch, paint as p } from './geometry.js'
import { barePVC, windowFinish } from './finishes.js'

const gasket='#535558'
const reverse=new Color(barePVC[0])
const silver=['#b9babc','satin']
const edge=['#868789','satin']
const lengths={HL:247,HM:168}

// Project the long axis of the film along each extrusion before a sash
// slides or the plan is reflected. The depth term wraps the narrow returns.
// Use the same origin above and below the cut through a vertical jamb.
function profileBox({vertical,axis},side,film) {
  const place=alongWall({x:vertical?axis:0,z:vertical?0:axis,vertical,flip:side<0})
  const along=vertical?2:0
  return (part,u,v,y,w,d,h,paint,r)=>{
    const geo=place(part,u,v,y,w,d,h,paint,r)
    if (paint!==film) return geo
    const {position,normal,color}=geo.attributes
    const coords=new Float32BufferAttribute(new Float32Array(position.count*2),2)
    const edges=new Float32BufferAttribute(new Float32Array(position.count*2),2)
    const upright=h>w
    for (let i=0;i<position.count;i++) {
      const x=position.getComponent(i,along), height=position.getY(i)
      const depth=side*(position.getComponent(i,2-along)-axis)
      const across=(upright?x:height)+depth
      coords.setXY(i,across/1150,(upright?height:x)/2500)
      // The finish schedule specifies only the room face. Fade out the
      // grain around the back bevel without interpolating between photo IDs.
      if (normal.getComponent(i,2-along)*side<-.5) {
        edges.setX(i,-1)
        color.setXYZ(i,reverse.r,reverse.g,reverse.b)
      }
    }
    geo.setAttribute('uv',coords)
    geo.setAttribute('uv1',edges)
    return geo
  }
}

// Across the 76 mm stile and up the length of the lever. The 50 mm
// ambient shadow grid cannot resolve the little gap under the grip.
function gripShadow(stile,{opening,side,y},u,kind) {
  const {position,normal,uv1}=stile.attributes
  const coords=uv1??new Float32BufferAttribute(new Float32Array(position.count*2),2)
  const axis=opening.vertical?0:2
  for (let i=0;i<position.count;i++) {
    if (normal.getComponent(i,axis)*side<.5) continue
    const dx=position.getComponent(i,2-axis)-u
    coords.setXY(i,.5+dx/80,(position.getY(i)-y)/(lengths[kind]/2+20))
  }
  stile.setAttribute('uv1',coords)
}

// Finish schedules p. 2 distinguish the two tracks of the double window.
// Both grips face the room. The shorter kitchen and utility fittings are
// estimates from the VBF248/140 photos. A single undivided light stays fixed.
function windowHardware(room,o,upgrade) {
  if (o.kind!=='glass' || !room) return
  if (!o.exterior) return {inner:'pull'}
  if (upgrade) return {inner:'KPS88'}
  if (!sashDividers(o).length) return
  if (o.height===600) return {inner:'frame'}
  if (room.includes('발코니') || room==='다용도실') return {inner:'HM'}
  if (room==='거실') return {inner:'HL',outer:'HM'}
  if (/^침실 |^알파룸|^멀티룸|^스터디룸|주방$|조리대/.test(room))
    return {inner:'HM',outer:'frame'}
  return {inner:'frame'}
}

// u is the centre of the lock stile. v increases towards the room from
// the face of that sash, even on a side wall or in a mirrored apartment.
function handle(box,part,kind,u,face,y,direction=1) {
  const fit=(offset,v,bottom,w,d,h,color,r=0)=>
    box(part,u+direction*offset-w/2,face+v,y+bottom,w,d,h,color,r)
  if (kind==='frame' || kind==='pull') {
    // Folded lip, recessed finger channel and backing plate.
    const h=kind==='pull'?190:156
    const finish=kind==='pull'?p.graphite:edge
    fit(0,-1,-h/2,32,5,h,finish,2)
    fit(0,4,3-h/2,23,2,h-6,'#585859')
    fit(11,4,-h/2,7,15,h,finish,2)
    fit(4,17,-h/2,21,6,h,kind==='pull'?p.device:silver,2)
    return
  }
  if (kind==='KPS88') {
    // Catalogue p. 64, locked position on the room-right operating leaf.
    fit(0,-1,27,34,13,101,edge,5)
    fit(0,11,29,30,4,97,p.lever,2)
    fit(0,15,68,25,40,24,silver,10)
    fit(0,40,-83,22,24,175,p.lever,10)
    return
  }
  // Innovation HL/HM have a square head and a free lower end. The
  // shorter HM on the outer track must clear the back of the inner sash.
  const length=lengths[kind], reach=kind==='HL'?65:50
  const shoulder=length/2-22
  fit(0,-1,shoulder-71,36,4,114,gasket,2)
  fit(0,2,shoulder-70,34,10,112,silver,3)
  fit(0,10,shoulder-25,26,21,52,edge,3)
  fit(0,16,shoulder,35,reach-15,40,silver,4)
  fit(0,reach-26,shoulder-8,28,26,10,p.steel,2)
  fit(0,reach-25,shoulder-length,26,24,length-3,silver,9)
}

// The moving stiles, seals, grip and clear pane share the same translation.
// The outside pane and the walking boundary always stay in the shell.
function innerSashes(box,divs,sill,head,hardware,paint) {
  const [start,end]=[divs[0],divs.at(-1)]
  // Keep the two grips clear of the opposite meeting stile, including
  // when both inner leaves of the 1,200 mm kitchen bay are retracted.
  const travel=Math.min(360,(Math.min(divs[1]-start,end-divs.at(-2))-180)/2)
  const bottom=sill+58, h=head-68-bottom
  return hardware.positions.map((u,i)=>{
    const frame=batch(),glass=batch()
    const first=i===0
    const left=first?start+54:divs.at(-2)-35
    const right=first?divs[1]+35:end-54
    // A pair overlaps on two rails. In a three-light bay the two end
    // leaves slide in front of the fixed centre on the same rail.
    const face=first || divs.length===4?122:93
    const a=left+(first?76:70), b=right-(first?70:76)
    const l=box(frame,left,face-26,bottom,a-left,26,h,paint,2)
    const r=box(frame,b,face-26,bottom,right-b,26,h,paint,2)
    gripShadow(first?l:r,hardware,u,hardware.inner)
    // Seat the seal on the room side of the glass. The reveal between
    // glass and handle stays PVC even when seen at a grazing angle.
    const lip=face-10
    for (const u of [a,b-3]) box(frame,u,lip,bottom+55,3,4,h-106,gasket)
    for (const [altitude,height] of [[bottom,52],[bottom+h-48,48]]) {
      box(frame,a,face-26,altitude,b-a,26,height,paint,2)
      box(frame,a,lip,altitude===bottom?altitude+height:altitude-3,b-a,4,3,gasket)
    }
    box(glass,a,face-17,bottom+52,b-a,8,h-100,p.mirror)
    handle(box,frame,hardware.inner,u,face,hardware.y)
    return {frame,glass,u,face,shift:first?travel:-travel}
  })
}

export function windowBay({base,upper,slice,glass},o,plan,f,cut,{side,room}) {
  const {vertical,axis,start,end,depth,kind,outerReveal=0}=o
  const box=profileBox(o,side,f.window)
  const ceiling=ceilingHeightFor(plan)
  const [sill,head]=windowProfile(o,plan)
  const w=end-start, passage=kind==='glass' && !o.exterior
  const upgraded=plan.installation.glazing.some(g=>g.opening===o && g.upgrade)
  const dividers=sashDividers(o,upgraded)
  const divs=[start,...dividers.map(u=>start+u),end]
  const hardware=windowHardware(room,o,upgraded)
  const y=passage?1070:sill<1000?1220:sill+Math.min(o.height/2,room==='주방'?480:405)
  const bay=hardware && {...hardware,opening:o,room,side,y,dividers,sashes:[]}
  const double=!!hardware?.outer
  const sash=kind==='glass' && !upgraded && !passage
  const metal=upgraded?['#76797d','satin']:['#b6b8ba','satin']
  const paint=windowFinish(f,o,room,upgraded)
  const outer=double?barePVC:paint
  const bottom=sill>=cut?upper:base
  // Stack 84B's bedroom slider clear of the outdoor-unit door.
  const openRight=plan.key==='84B' && axis===13900
  const gap=passage?Math.min(divs[1]-start,end-divs.at(-2)):0
  const panelX=openRight?start:start+gap
  const panelWidth=w-gap
  if (vertical) base.block(axis-depth/2,panelX,depth,panelWidth)
  else base.block(panelX,axis-depth/2,panelWidth,depth)
  // Carry the wall out to the facade behind an inset frame. Positive
  // profile depth always points into the room, including mirrored homes.
  const outside=-depth/2-outerReveal, wallDepth=depth+outerReveal
  if (sill) {
    box(base,start,outside,0,w,wallDepth,Math.min(cut,sill),p.wall)
    if (sill>cut) box(upper,start,outside,cut,w,wallDepth,sill-cut,p.wall)
    box(bottom,start,outside-16,sill-18,w,wallDepth+32,22,paint,2)
  }
  if (head<ceiling) box(upper,start,outside,head,w,wallDepth,ceiling-head,p.wall)
  if (passage) {
    box(glass,panelX,-6,0,panelWidth,12,head,p.mirror)
    box(base,start,-83,0,w,166,14,metal)
    // The 63 living bay has unequal leaves. Its leading stile follows
    // the retracted panel, not the centre line of the closed window.
    divs[openRight?divs.length-2:1]=openRight?start+panelWidth:panelX
  }
  const casing=double?124:64
  const face=double?14:58
  const paneBottom=sill+(upgraded?61:109), paneTop=head-(upgraded?62:110)
  const jambInset=upgraded?82:130, barHalf=upgraded?41:35
  function frame(group,from,to) {
    if (to<=from) return
    const h=to-from
    if (!passage) box(group,start,-10,from,w,20,h,kind==='grille'?'#656965':p.glass)
    for (const u of divs) {
      const jamb=u===start || u===end
      const width=upgraded?82:!jamb && sash?70:54
      const a=u===start?start:u===end?end-width:u-width/2
      if (upgraded) {
        box(group,a,-44,from,82,88,h,paint,2)
        box(group,a+7,-47,from,68,94,h,metal)
        box(group,a+12,-48,from,58,96,h,paint,2)
      } else if (sash && jamb) {
        // The drawings leave 130 mm to the visible pane at the jamb.
        box(group,a,-casing,from,width,2*casing,h,paint)
        const stile=box(group,u===start?start+54:end-130,-58,from,76,58+face,h,outer)
        const grip=hardware?.outer??hardware?.inner
        if (group===upper && lengths[grip]) gripShadow(stile,bay,u===start?start+91:end-91,grip)
      } else {
        const front=double?face:64
        box(group,a,-64,from,width,64+front,h,paint)
        box(group,a+width/2-3,-66,from,6,68+front,h,metal)
      }
      if (sash || upgraded) {
        const low=Math.max(from,paneBottom+3),high=Math.min(to,paneTop-3)
        if (high<=low) continue
        const inset=jamb?jambInset:barHalf
        if (u!==end) box(group,u+inset,9,low,3,4,high-low,gasket)
        if (u!==start) box(group,u-inset-3,9,low,3,4,high-low,gasket)
      }
    }
    if (kind==='grille') for (let y=from;y<to;y+=95)
      box(group,start,-55,y,w,110,Math.min(20,to-y),metal)
  }
  frame(base,sill,cut)
  frame(upper,Math.max(cut,sill),head)
  box(slice,start,-48,cut,w,96,13,'#92acae')
  if (sash) {
    box(bottom,start+54,-57,sill+55,w-108,57+face,54,outer)
    box(upper,start+54,-57,head-110,w-108,57+face,45,outer)
  }
  if (sash || upgraded) {
    for (const y of [paneBottom,paneTop-3])
      box(y>=cut?upper:base,start+jambInset,9,y,w-2*jambInset,4,3,gasket)
  }
  if (upgraded) {
    box(bottom,start,-44,sill,w,88,61,paint)
    box(upper,start,-44,head-62,w,88,62,paint)
  } else {
    const rail=double?124:80
    if (!passage) box(bottom,start,-rail,sill,w,2*rail,55,paint)
    box(upper,start,-rail,head-65,w,2*rail,65,paint)
  }
  if (sash && room==='주방' && o.height===1250 && w===1200)
    box(upper,start-18,depth/2,sill-28,w+36,76,28,f.top,4)
  if (!hardware) return
  if (passage) {
    // Recruitment correction p. 71 specifies only one pull per partition.
    bay.positions=[openRight?start+panelWidth:panelX]
    handle(box,upper,hardware.inner,bay.positions[0],64,y,openRight?-1:1)
  } else if (upgraded) {
    const right=(vertical?-side:side)>0
    bay.positions=[right?end-41:start+41]
    handle(box,upper,hardware.inner,bay.positions[0],48,y)
  } else {
    bay.positions=[start+91,end-91]
    bay.positions.forEach((u,i)=>handle(box,upper,hardware.outer??hardware.inner,u,face,y,i?-1:1))
    if (double) {
      for (const v of [80,109]) {
        box(bottom,start+54,v-3,sill+55,w-108,6,7,p.steel)
        box(upper,start+54,v-3,head-72,w-108,6,7,p.steel)
      }
      bay.sashes=innerSashes(box,divs,sill,head,bay,paint)
    }
  }
  return bay
}
