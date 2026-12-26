// The A3 drawing is in points at 1:2400. World coordinates use metres,
// with +x to the right and +z towards the bottom of the drawing.
export const metres = 25.4 / 72 * 2.4
export const origin = [527,435]
export const toWorld = ([x,y]) => [(x-origin[0])*metres,(y-origin[1])*metres]
export const toPlan = ({x,z}) => [x/metres+origin[0],z/metres+origin[1]]
export const rectangle = (x,z,r,b) => [[x,z],[x,b],[r,b],[r,z]]
// The point a fraction t of the way from p to q.
export const between = (p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
// Points along an ellipse, clockwise on the plan. Angles in degrees, 0 to the right.
export function arc(x,z,rx,rz,start=0,end=360,steps=32) {
  return Array.from({length:steps+1},(_,i)=>{
    const a = (start+(end-start)*i/steps)*Math.PI/180
    return [x+rx*Math.cos(a),z+rz*Math.sin(a)]
  })
}
