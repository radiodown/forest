import { Matrix4 } from 'three'

// Placing and outlines that several products share. All in mm.
export const move=(x,y,z)=>new Matrix4().makeTranslation(x,y,z)
// The y axis of a turned part looks to the front, or to the back.
export const ahead=(x,y,z)=>move(x,y,z).multiply(new Matrix4().makeRotationX(Math.PI/2))
export const behind=(x,y,z)=>move(x,y,z).multiply(new Matrix4().makeRotationX(-Math.PI/2))
// Turned around the upright axis, to the left as seen from above.
export const spun=angle=>new Matrix4().makeRotationY(angle)
export const rect=(w,h,x=0,y=0)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
export const rounded=(w,h,r,x=0,y=0)=>[[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([a,b],c)=>Array.from({length:5},(_,i)=>{
  const angle=(c+i/4)*Math.PI/2
  return [x+a*(w/2-r)+r*Math.cos(angle),y+b*(h/2-r)+r*Math.sin(angle)]
}))
