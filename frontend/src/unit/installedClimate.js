import { Shape, ShapeGeometry } from 'three'
import { paint as p } from './geometry.js'

const enamel=p.trim, lip=['#cececa','satin']
const inlet='#696c6b', dark='#313535'

// Draw against the underside of the ceiling, with the long axis along u.
function ceilingPanel(part,{x,z,w,d},top,mirrored) {
  const vertical=d>w
  const sign=mirrored?-1:1
  const point=(u,v)=>vertical?[x-v,z+u*sign]:[x+u*sign,z+v]
  function plate(u,v,drop,width,depth,h,paint,r=0) {
    const [a,b]=point(u,v)
    const dx=vertical?depth:width,dz=vertical?width:depth
    part.box(a-dx/2,b-dz/2,top-drop,dx,dz,h,paint,r)
  }
  function disc(u,v,drop,r,h,paint,inner=r) {
    const [a,b]=point(u,v)
    part.rod(a,b,top-drop,a,b,top-drop+h,r,paint,inner,r>20?48:16)
  }
  return {plate,disc,vertical,span:Math.max(w,d)}
}

export function diffuser(part,item,top) {
  const {disc}=ceilingPanel(part,item,top,false)
  disc(0,0,9,77,10,p.trim)
  disc(0,0,12,72,5,p.frame)
  disc(0,0,13,66,3,'#414243')
  disc(0,0,22,58,9,p.trim,50)
  disc(0,0,24,53,3,'#e0deda')
  disc(0,0,26,50,3,p.trim)
  disc(0,38,27,2,1,p.deviceEdge)
}

// LG 1-Way GRILL. Air cleaning changes the filter and indicator, not
// the size or the positions of the indoor units within an ALT package.
export function airCassette(part,unit,top,mirrored) {
  const {premium,purifier}=unit
  const {plate,disc,span}=ceilingPanel(part,unit,top,mirrored)
  const vent=span-178
  plate(0,0,8,span-16,484,9,lip,4)
  plate(0,0,32,span,500,27,enamel,10)
  plate(0,13,33,span-8,2,2,lip)
  plate(0,113,34,vent+32,161,4,'#bbbdbb',2)
  plate(0,113,35,vent+26,155,3,inlet)
  for (let i=0;i<12;i++) plate(0,39+i*13.4,38,vent+27,9,5,enamel,1)
  const ribs=Math.ceil(vent/126)
  for (let i=1;i<ribs;i++) plate((i/ribs-.5)*vent,113,39,4,156,6,lip)
  // Recessed outlet with internal guide fins and an additional inner
  // air guide on the premium models (apartment catalogue pp. 17–18).
  plate(0,-135,34,vent+20,117,4,lip,2)
  plate(0,-135,35,vent+14,110,3,dark)
  for (let i=-4;i<=4;i++) plate(i*vent/9,-136,38,4,95,4,inlet)
  if (premium) {
    plate(0,-103,42,vent-7,23,7,['#818f93','satin'],3)
    plate(0,-112,43,vent-11,3,2,lip)
  }
  plate(0,-151,45,vent-4,premium?58:74,8,enamel,3)
  plate(0,-178,46,vent-12,3,3,lip)
  const edge=span/2-57
  plate(edge,-134,33,15,43,2,lip,1)
  disc(edge,-146,35,4,3,dark)
  disc(edge,-132,35,3,3,p.glow)
  if (purifier) {
    plate(edge,-83,34,10,33,3,p.device,1)
    for (const v of [-93,-83,-73]) disc(edge,v,35,3,2,['#67cfbe','deviceGlass'])
  }
  if (premium) {
    // Standby temperature is an example, like the wall control display.
    const white=['#f9fcff','deviceGlass']
    const sign=unit.space==='거실' || unit.vertical?-1:1
    plate(0,-33,32.5,116,47,2,['#c2c6c7','deviceGlass'],1)
    disc(-39*sign,-33,34,5,2,purifier?['#5edcb8','deviceGlass']:white)
    for (const [u,segments] of [[-11,'abdeg'],[11,'bcfg']]) {
      for (const [key,dx,dz] of [['a',0,14],['b',8,7],['c',8,-7],['d',0,-14],
        ['e',-8,-7],['f',-8,7],['g',0,0]]) {
        if (segments.includes(key)) plate(sign*(u+dx),-33+sign*dz,33.5,dx?3:14,dx?12:3,2,white)
      }
    }
    disc(28*sign,-33+11*sign,34,2.5,2,white)
  }
}

// FHD3-C150P. Its light follows two straight edges joined by semicircles.
export function bathDryer(part,item,top,mirrored) {
  const {plate,disc,vertical}=ceilingPanel(part,item,top,mirrored)
  plate(0,0,24,477,314,25,enamel,12)
  function capsule(r,drop,paint) {
    const shape=new Shape()
    shape.absarc(85,0,r,-Math.PI/2,Math.PI/2)
    shape.absarc(-85,0,r,Math.PI/2,Math.PI*1.5)
    const geo=new ShapeGeometry(shape,24).rotateX(Math.PI/2)
    if (vertical) geo.rotateY(Math.PI/2)
    part.add(geo.translate(item.x,top-drop,item.z),paint,false)
  }
  capsule(132,25,'#a9aaa8')
  capsule(128,26,['#e9f7ff','light'])
  capsule(121,27,'#d5d3d0')
  capsule(117,28,p.trim)
  const u=108
  disc(u,0,30,60,4,lip)
  disc(u,0,31,55,3,'#151719')
  for (let i=-2;i<=2;i++) {
    const v=i*18
    plate(u,v,34,2*Math.sqrt(54**2-v*v),6,4,p.device,1)
  }
  for (const a of [-95,-68,-41]) disc(a,0,30,4,2,lip)
  plate(-68,-21,29,58,3,2,p.deviceEdge)
}
