import { CapsuleGeometry, Float32BufferAttribute } from 'three'
import { paint as p, roundedBox } from './geometry.js'

const {lever:nickel,leverEdge:rim}=p
const seal='#655f56'

// Work from the hinge towards the latch in both poses. Only the collision
// rectangle changes length when the hinge edge is hidden inside the jamb.
export function doorLeaf(group,[x,z,w,d],height,paint,{direction,span,seed,paired,turning,glass}) {
  const alongX=w>d, length=Math.max(w,d), half=Math.min(w,d)/2
  const at=(u,v,y)=>{
    const t=direction>0?u:length-u
    return alongX?[x+t,z+half+v,y]:[x+half+v,z+t,y]
  }
  const sheet=[paint[0],'leaf',paint[2]]
  // Use a different crop per opening within a 1.15 × 2.5 m strip.
  // Leave a border for the coarsest mip and preserve the full-height UVs
  // when the 1,050 mm plan cut hides the upper part of the leaf.
  const width=Math.min(.90,span/1150)
  const start=.05+(.90-width)*(seed%97)/97
  const bottom=.025+.05*(seed%79)/79
  function board(u,y,l,h) {
    const [cx,cz]=at(u+l/2,0)
    const geo=roundedBox(alongX?l:w,h,alongX?d:l,1,2)
    const {position}=geo.attributes
    const uv=new Float32BufferAttribute(new Float32Array(position.count*2),2)
    geo.setAttribute('uv',uv)
    // Distances in mm from the two edges follow the TP147 and its shadow.
    const edges=paired || turning ? null : uv.clone()
    if (edges) geo.setAttribute('uv1',edges)
    for (let i=0;i<position.count;i++) {
      const offset=alongX?position.getX(i):position.getZ(i)
      const across=u+l/2+direction*offset
      edges?.setXY(i,across,length-across)
      // Wrap across the exposed latch edge and cut face as well. The
      // signed depth rotates with the leaf, keeping each face's own crop.
      const depth=direction*(alongX?position.getZ(i):-position.getX(i))
      uv.setXY(i,start+width*across/length+depth/1150,
        bottom+(y+h/2+position.getY(i)+depth)/2500)
    }
    group.add(geo.translate(cx,y+h/2,cz),sheet)
  }
  function insert(layer,u,y,l,h,depth,color) {
    const [cx,cz]=at(u+l/2,0)
    const dx=alongX?l:depth, dz=alongX?depth:l
    layer.box(cx-dx/2,cz-dz/2,y,dx,dz,h,color)
  }
  if (turning) {
    // DF180 has a glazed centre. A cutaway keeps a thin slice of the pane.
    const jamb=94, inside=length-2*jamb, top=glass?height-84:height+10
    for (const u of [0,length-jamb]) board(u,10,jamb,height)
    board(jamb,10,inside,128)
    if (glass) board(jamb,top,inside,94)
    for (const u of [jamb,jamb+inside-6]) insert(group,u,138,6,top-138,22,seal)
    insert(group,jamb,138,inside,6,22,seal)
    if (glass) insert(group,jamb,top-6,inside,6,22,seal)
    insert(glass??group,jamb+6,144,inside-12,top-144-(glass?6:0),8,glass?p.glass:'#9eaeb0')
  } else board(0,10,length,height)
  if (paired) return

  // The latch plate is visible on the exposed edge when the door is open.
  insert(group,length-.5,892,2,126,23,nickel)
  insert(group,length+1.5,948,3,14,12,rim)

  if (turning) {
    // Keep the PVC door's downward grips within its narrow lock stile.
    for (const side of [-1,1]) {
      const point=v=>at(length-47,side*(half+v),1005)
      const [x,z]=point(5)
      const dx=alongX?34:12, dz=alongX?12:34
      group.box(x-dx/2,z-dz/2,921,dx,dz,116,nickel,5)
      group.rod(...point(10),...point(54),11,nickel,10,16)
      const [cx,cz]=point(54)
      group.box(cx-11,cz-11,888,22,22,128,nickel,10)
    }
    return
  }

  // TP147 reference, schedule p. 2. The round rose, spindle and tapered
  // lever share one handle axis on both sides of the panel.
  const lock=length-82
  for (const side of [-1,1]) {
    const point=(u,v)=>at(lock-u,side*(half+v),955)
    function collar(from,to,radius,color,end=radius) {
      group.rod(...point(0,from),...point(0,to),radius,color,end,radius>20?32:16)
    }
    collar(-1,1,30,seal)
    collar(1,7,29.5,nickel,29)
    collar(7,8,29,nickel,28)
    collar(8,12,12,rim,10)
    collar(12,49,10,nickel,9)
    const lever=new CapsuleGeometry(9,94,3,14,8).rotateZ(-Math.PI/2)
    const pos=lever.attributes.position
    for (let i=0;i<pos.count;i++) {
      const t=(pos.getX(i)+56)/112
      const curve=Math.sin(Math.PI*t)
      pos.setXYZ(i,pos.getX(i),pos.getY(i)*(1-.22*curve-.26*t)-1.8*curve,
        pos.getZ(i)*(1.18-.22*t)+side*(alongX?-direction:direction)*4*(curve-t))
    }
    // Turn the lever back towards the hinges, including in mirrored plans.
    lever.rotateY(alongX?(direction>0?Math.PI:0):direction*Math.PI/2)
    lever.computeVertexNormals()
    const [a,b,y]=point(47,49)
    group.add(lever.translate(a,y,b),nickel,false)
  }
}
