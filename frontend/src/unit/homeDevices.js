import { CircleGeometry, PlaneGeometry, RingGeometry } from 'three'
import { paint as p } from './geometry.js'
import { facing } from './roomSurfaces.js'

// The front proportions follow the four home network products on p.12
// of the 84A finish schedule. Dimensions and standby readings are examples.
export const devices={
  pad:{code:'IHN-1300D',width:190,height:350,elevation:1410,chin:43,dial:17},
  bedroom:{code:'IEM-501D',width:108,height:108,elevation:1190,chin:34,dial:13},
  entry:{code:'ISS-501',width:108,height:108,elevation:1190,chin:34},
  tv:{code:'muPAD 10H',width:244,height:155,elevation:1230,chin:0},
}

const glass=color=>[color,'deviceGlass']
const {device:graphite,deviceEdge:rim}=p
const white='#e0e6f1', muted='#8c9aac', accent='#afa3ff', track='#30364a'
const rad=Math.PI/180

// Local X is right as seen from the room. Reverse it once for mirrored
// apartments so that the dial, digits and asymmetric icons stay readable.
export function mountDevice(part,plan,{face,u,device,offset}) {
  const {width:w,height:h,elevation,chin,dial}=device
  const {vertical,axis,side}=face
  const sign=plan.mirrored?-1:1
  const along=x=>u+x*sign*(vertical?-side:side)
  const yaw=vertical?side*Math.PI/2:side>0?0:Math.PI
  function point(x,y,depth) {
    const n=axis+side*(offset+depth)
    return [vertical?n:along(x),vertical?along(x):n,elevation+y]
  }
  function plate(y,width,height,back,front,paint,r) {
    const [a,b,l,d]=facing(face,u-width/2,width,front-back,offset+back)
    part.box(a,b,elevation+y-height/2,l,d,height,paint,r)
  }
  function disc(x,y,r,back,front,paint,top=r) {
    part.rod(...point(x,y,back),...point(x,y,front),r,paint,top,r>8?40:16)
  }
  // The thin strokes and arcs are triangles in the same batch as the
  // casing. No screen image, font load or separate transparent pass.
  function mark(geo,x,y,color,depth=18.6) {
    const [a,b,c]=point(x,y,depth)
    part.add(geo.rotateY(yaw).translate(a,c,b),glass(color),false)
  }
  function line(x,y,dx,dy,t,color) {
    const bar=new PlaneGeometry(Math.hypot(dx,dy),t).rotateZ(Math.atan2(dy,dx*sign))
    mark(bar,x+dx/2,y+dy/2,color)
  }
  function arc(x,y,r,t,color,from=0,to=360) {
    const start=sign<0?180-to:from
    const segments=Math.ceil((to-from)/360*(r>20?96:28))
    mark(new RingGeometry(r-t/2,r+t/2,segments,1,start*rad,(to-from)*rad),x,y,color)
  }
  function dot(x,y,r,color,depth) {
    mark(new CircleGeometry(r,r>8?36:16),x,y,color,depth)
  }

  // Recessed mounting plate, radiused metal housing, polished edge,
  // continuous cover glass and a separate lower control strip.
  const y=-h/2+chin/2
  plate(0,w-9,h-9,0,6,'#17191d')
  plate(0,w,h,3,15,graphite,5)
  plate(0,w-1,h-1,11,16,rim,2.5)
  plate(0,w-3,h-3,12,17.5,glass('#050608'),2.7)
  plate(chin/2,w-24,h-chin-20,12,18,glass('#101524'),3)
  if (chin) plate(y,w-3,chin-3,12,17.9,'#35363a',2)
  if (dial) {
    const x=w/2-dial-8
    disc(x,y,dial+1.5,17.8,18.5,'#0b0c0f')
    disc(x,y,dial,18.5,20,rim,dial-.6)
    disc(x,y,dial-1,20,24.5,graphite,dial-1.4)
    disc(x,y,dial-1.4,24.5,25.4,'#303136',dial-2.5)
    dot(x,y+dial-5,1,white,25.7)
    for (let i=0;i<8;i++) dot(-w/2+13+i*3.4,y,1,'#050609',18.2)
  }
  if (device===devices.pad || device===devices.tv) {
    disc(0,h/2-6,2.7,17.4,17.9,graphite)
    disc(0,h/2-6,2,17.9,18.3,glass('#090d16'))
    dot(-.65,h/2-5.4,.55,muted)
  }
  standby(device,{line,arc,dot})
}

// Standby graphics are drawn in millimetres. The same strokes scale from
// the bedroom switch to the large thermostat on the living-room wall.
function standby(device,{line,arc,dot}) {
  function clock(x,y,h) {
    const t=.083*h
    line(x-1.32*h,y+.29*h,.28*h,.2*h,t,white)
    line(x-1.06*h,y+.5*h,0,-h,t,white)
    for (const a of [x-.47*h,x+.47*h]) {
      for (const s of [-1,1]) line(a+s*.27*h,y-.23*h,0,.46*h,t,white)
      arc(a,y+.23*h,.27*h,t,white,0,180)
      arc(a,y-.23*h,.27*h,t,white,180,360)
    }
    for (const s of [-1,1]) dot(x,y+s*.2*h,t*.7,white)
    arc(x+1.15*h,y+.27*h,.23*h,t,white)
    arc(x+1.15*h,y-.23*h,.27*h,t,white)
  }
  function temperature(x,y,h) {
    const t=.08*h
    arc(x-.43*h,y+.24*h,.26*h,t,white,-44,180)
    line(x-.24*h,y+.066*h,-.46*h,-.566*h,t,white)
    line(x-.73*h,y-.5*h,.59*h,0,t,white)
    arc(x+.26*h,y+.26*h,.24*h,t,white,-90,165)
    arc(x+.26*h,y-.26*h,.26*h,t,white,-165,90)
    arc(x+.77*h,y+.43*h,.085*h,.05*h,white)
  }
  function sun(x,y,r,color) {
    arc(x,y,.5*r,.16*r,color)
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4,dx=r*Math.cos(a),dy=r*Math.sin(a)
      line(x+.75*dx,y+.75*dy,.28*dx,.28*dy,.14*r,color)
    }
  }
  function power(x,y,r,color) {
    arc(x,y,.8*r,.17*r,color,125,415)
    line(x,y+.15*r,0,.95*r,.17*r,color)
  }
  function lock(x,y,r,color) {
    arc(x,y+.28*r,.46*r,.16*r,color,0,180)
    for (const s of [-1,1]) line(x+s*.46*r,y+.28*r,0,-.32*r,.16*r,color)
    for (const dy of [0,-.88]) line(x-.74*r,y+dy*r,1.48*r,0,.16*r,color)
    for (const s of [-1,1]) line(x+s*.66*r,y,0,-.88*r,.16*r,color)
    dot(x,y-.44*r,.14*r,color)
  }
  function wifi(x,y) {
    for (const r of [4,7,10]) arc(x,y,r,1.4,muted,45,135)
    dot(x,y,1.2,muted)
  }

  if (device===devices.pad) {
    clock(-46,126,13)
    wifi(58,121)
    arc(0,25,58,4,track,-45,56)
    arc(0,25,58,4,accent,56,225)
    dot(58*Math.cos(56*rad),25+58*Math.sin(56*rad),4,white,18.9)
    temperature(0,27,35)
    for (const x of [-19,19]) line(x-5,-22,10,0,1.6,muted)
    line(19,-27,0,10,1.6,muted)
    line(-63,-53,126,0,.8,track)
    for (const x of [-46,0,46]) dot(x,-85,17,x<0?'#48416e':track,18.3)
    sun(-46,-85,9,white)
    power(0,-85,8,muted)
    lock(46,-85,9,muted)
  } else if (device===devices.tv) {
    clock(-36,4,38)
    line(36,-32,0,64,1,track)
    sun(70,18,13,'#ffce84')
    temperature(70,-14,18)
    wifi(91,43)
  } else if (device===devices.bedroom) {
    clock(-10,19,15)
    sun(24,19,7,accent)
    line(6,1,24,0,1.1,track)
    line(-31,1,37,0,1.1,accent)
    dot(6,1,1.9,white,18.9)
  } else {
    sun(-19,27,9,'#ffce84')
    temperature(-19,5,12)
    line(1,-3,0,38,1,track)
    power(21,28,6,accent)
    lock(21,6,6,white)
    for (const [i,icon] of [sun,power,lock].entries()) icon((i-1)*28,-37,5,muted)
  }
}
