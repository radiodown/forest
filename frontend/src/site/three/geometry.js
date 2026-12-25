import {
  BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2,
} from 'three'
import { metres } from '../siteMetrics.js'

// Ground plans use A3 points. All meshes and camera coordinates use metres,
// with +x to the right and +z towards the bottom of the site drawing.
export const toWorld = ([x,y]) => [(x-527)*metres,(y-435)*metres]
export const toPlan = ({x,z}) => [x/metres+527,z/metres+435]
export const rectangle = (x,z,r,b) => [[x,z],[x,b],[r,b],[r,z]]

export function contains(ring,[x,z]) {
  let inside = false
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b] = ring[i], [u,v] = ring[j]
    if ((b>z)!==(v>z) && x<a+(u-a)*(z-b)/(v-b)) inside = !inside
  }
  return inside
}

export function edge(ring, i) {
  const [x,z] = ring[i]
  const [r,b] = ring[(i+1)%ring.length]
  const length = Math.hypot(r-x,b-z)
  const dx = (r-x)/length, dz = (b-z)/length
  const at = (along, out=0) => [x+along*dx-out*dz, z+along*dz+out*dx]
  return {length, at, front:dx>0 || dz<0, normal:[-dz,dx]}
}

// A single indexed mesh per building. Window strips reuse a single storey
// of the atlas vertically, so geometry cost doesn't grow with floor count.
export function surfaces() {
  const positions = [], colors = [], uvs = [], indices = []
  const color = new Color()
  function vertex([x,z], y, u, v) {
    positions.push(x,y,z)
    colors.push(color.r,color.g,color.b)
    uvs.push(u,v)
  }
  function panel(a,b,low,high,tint,tile=0,repeat=1) {
    const i = positions.length/3
    // Tile zero reserves its left strip for small lobby number signs.
    const u = tile ? (tile+.012)/8 : .06, v = tile ? (tile+.988)/8 : .06
    color.set(tint)
    vertex(a, low, u, 0)
    vertex(b, low, v, 0)
    vertex(b, high, v, repeat)
    vertex(a, high, u, repeat)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function quad(ring, heights, tint, uv) {
    const start = positions.length/3
    color.set(tint)
    for (let i=0;i<4;i++) vertex(ring[i],heights[i],uv?.[i][0] ?? .06,uv?.[i][1] ?? .5)
    indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  function cap(ring, height, tint, uv) {
    const start = positions.length/3
    color.set(tint)
    for (const point of ring) {
      if (uv) vertex(point,height,...uv(point))
      else vertex(point,height,.06,.5)
    }
    for (const [a,b,c] of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(...p)),[]))
      indices.push(start+a,start+c,start+b)
  }
  function block(ring,low,high,sides,roof,tile=0) {
    ring.forEach((a,i)=>panel(a,ring[(i+1)%ring.length],low,high,sides,tile))
    cap(ring,high,roof)
  }
  function build() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
    geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    return geometry
  }
  return {panel,quad,cap,block,build,get vertexCount(){return positions.length/3}}
}

// The point a fraction of the way from p to q.
export const mixed = (p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]

// Fractions of the way from p to q that lie outside a ring.
export function outside(ring,p,q) {
  const cuts = [0,1]
  ring.forEach(([a,b],i)=>{
    const [c,d] = ring[(i+1)%ring.length]
    const det = (q[0]-p[0])*(d-b)-(q[1]-p[1])*(c-a)
    if (Math.abs(det)<1e-9) return
    const t = ((a-p[0])*(d-b)-(b-p[1])*(c-a))/det, s = ((a-p[0])*(q[1]-p[1])-(b-p[1])*(q[0]-p[0]))/det
    if (t>0 && t<1 && s>=0 && s<=1) cuts.push(t)
  })
  cuts.sort((a,b)=>a-b)
  return cuts.slice(1).map((t,i)=>[cuts[i],t]).filter(([a,b])=>!contains(ring,mixed(p,q,(a+b)/2)))
}
