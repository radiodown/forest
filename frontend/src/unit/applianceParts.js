import { CircleGeometry, PlaneGeometry, RingGeometry } from 'three'

// Appliance coordinates in mm. u runs to the user's right, v towards the
// aisle. The pose already accounts for both the cabinet and the apartment.
export function applianceParts(part,{x,z,vertical,side,right}) {
  function point(u,v,y) {
    return vertical?[x+side*v,z+right*u,y]:[x+right*u,z+side*v,y]
  }
  function box(u,v,y,w,d,h,paint,r=0) {
    const [a,b]=point(u,v)
    const [dx,dz]=vertical?[d,w]:[w,d]
    part.box(a-dx/2,b-dz/2,y,dx,dz,h,paint,r)
  }
  function dial(u,v,y,r,d,paint,tip=r) {
    part.rod(...point(u,v,y),...point(u,v+d,y),r,paint,tip,32)
  }
  // Thin printed marks share the housing's batch. The reverse side of
  // a mirrored plan must retain the winding of the arcs and digits.
  function ink(at,color,horizontal=false) {
    const sign=right*side*(vertical?-1:1)
    const yaw=vertical?side*Math.PI/2:side>0?0:Math.PI
    function mark(geo,u,h) {
      const [a,b,y]=horizontal?point(u,-h,at):point(u,at,h)
      if (horizontal) geo.rotateX(-Math.PI/2)
      part.add(geo.rotateY(yaw).translate(a,y,b),color,false)
    }
    function line(u,y,dx,dy,t=1) {
      mark(new PlaneGeometry(Math.hypot(dx,dy),t).rotateZ(Math.atan2(dy,sign*dx)),u+dx/2,y+dy/2)
    }
    function ring(u,y,r,t=1,opening=0) {
      mark(new RingGeometry(r-t/2,r+t/2,r>25?80:24,1,
        (Math.PI+opening)/2,Math.PI*2-opening),u,y)
    }
    function dot(u,y,r) { mark(new CircleGeometry(r,16),u,y) }
    function power(u,y,r) {
      ring(u,y,r,1.2,1)
      line(u,y,0,r*1.28,1.3)
    }
    return {line,ring,dot,power}
  }
  return {box,dial,ink,point}
}
