import { socketSpecs } from '../plan/model.js'
import { bathroomSpec } from './bathroom.js'
import { batch, paint } from './geometry.js'
import { facing } from './roomSurfaces.js'
import { powerPoints } from './powerPoints.js'
import { cut } from './structure.js'

// Local X runs along the plate, Y is up and depth is measured from the
// finished wall. The model root handles reflection for the entire home.
function plate(part,point) {
  const {face,u,kind,width,height,elevation,offset}=point
  const {vertical,axis,side}=face
  function at(x,y,depth) {
    const n=axis+side*(offset+depth)
    return [vertical?n:u+x,vertical?u+x:n,elevation+y]
  }
  function box(x,y,w,h,depth,d,color,r=0) {
    const [a,b,l,t]=facing(face,u+x-w/2,w,d,offset+depth)
    part.box(a,b,elevation+y-h/2,l,t,h,color,r)
  }
  function disc(x,y,r,depth,d,color,top=r) {
    part.rod(...at(x,y,depth),...at(x,y,depth+d),r,color,top,r>10?24:12)
  }
  const white=paint.trim, rim='#aaa69e', dark='#312f2d'
  box(0,0,width,height,0,5,rim)
  box(0,0,width-2,height-2,3,10,white,4)
  if (kind==='panel') {
    box(0,0,width-26,height-26,12,3,rim)
    box(0,0,width-30,height-30,14,6,'#eeeae3',3)
    box(126,0,26,92,20,4,'#686661',2)
    box(132,0,12,86,24,6,paint.steel)
    for (let i=0;i<4;i++) box(-95,154+i*10,76,3,20,1,rim)
    return
  }
  if (kind==='revision') {
    // A closed cover marks an unspecified outlet without implying a port count.
    box(0,0,66,66,12,2,rim)
    box(0,1,63,61,14,6,'#f4f1ed',3)
    box(0,-24,23,3,20,1,rim)
    return
  }
  const spec=socketSpecs[kind]
  const first=spec.data?(-width/2+(kind==='media'?29:34)):spec.power===2?-25:0
  for (let i=0;i<spec.power;i++) {
    const x=first+50*i
    disc(x,0,23,12,3,rim,22)
    disc(x,0,20,15,1,'#75736e')
    disc(x,0,18,16,1,'#d5d2cb')
    for (const sign of [-1,1]) {
      disc(x+8*sign,5*sign,3.5,17,1,dark)
      box(x-9*sign,15*sign,6,4,17,1,paint.steel)
    }
  }
  if (spec.data) {
    const x=first+50*spec.power
    box(x-23,0,1,62,13,1,paint.frame)
    function jack(y,w,color) {
      box(x,y,26,22,13,2,paint.frame)
      box(x,y,w,12,15,1,dark)
      box(x,y-7,7,4,15,1,dark)
      box(x,y+4,w-3,2,16,1,color)
    }
    jack(spec.phone?15:0,17,'#7191a4')
    if (spec.phone) jack(-15,13,'#c3a674')
    if (spec.tv) {
      disc(x+31,0,10,13,6,paint.steel)
      disc(x+31,0,7,19,1,white)
      disc(x+31,0,3,20,1,dark)
    }
  }
  if (kind==='B' || kind==='BO') {
    box(0,32,62,9,13,13,paint.steel,3)
    box(0,35,65,5,20,48,'#e6e5e0',2)
  }
  return depth=>at(first,0,depth)
}

function cord(part,plug,end,bend) {
  const color='#585652'
  part.rod(...plug(17),...plug(45),17,color,15,24)
  const [x,z,y]=plug(37)
  part.rod(x,z,y,x,z,y-32,9,color,6)
  part.tube([[x,z,y-26],[x,z,y-92],bend,end],4.5,color)
}

function bidetCord(parts,point,plug,plan) {
  for (const {item} of plan.fittings) {
    const [kind,x,z,angle]=item
    if (kind!=='wc' || Math.hypot(x-point.x,z-point.z)>700 || !bathroomSpec(plan,item).bidet) continue
    const a=angle*Math.PI/180, dx=Math.cos(a), dz=Math.sin(a)
    const side=Math.sign((point.z-z)*dx-(point.x-x)*dz) || 1
    const at=(u,v,h)=>[x+dx*u-dz*v*side,z+dz*u+dx*v*side,h]
    cord(parts.bidetCord??=batch(),plug,at(121,168,427),at(98,242,326))
    return
  }
}

export function electrical(parts,plan,faces) {
  const points=powerPoints(plan,faces)
  for (const point of points) {
    const high=point.elevation+point.height/2>cut
    const plug=plate(high?parts.upper:parts.base,point)
    if (point.kind==='B') bidetCord(parts,point,plug,plan)
  }
  return points
}
