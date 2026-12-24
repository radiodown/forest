import {
  BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2,
} from 'three'
import { metres } from '../siteMetrics.js'

// Ground plans use A3 points. All meshes and camera coordinates use metres,
// with +x to the right and +z towards the bottom of the site drawing.
export const toWorld = ([x,y]) => [(x-527)*metres,(y-435)*metres]
export const rectangle = (x,z,r,b) => [[x,z],[x,b],[r,b],[r,z]]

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
  function sheet([a,b,c,d],height,tile) {
    const i = positions.length/3
    const u = (tile+.01)/8, v = (tile+.99)/8
    color.set('#ffffff')
    vertex(a,height,u,0)
    vertex(b,height,v,0)
    vertex(c,height,v,1)
    vertex(d,height,u,1)
    indices.push(i,i+1,i+2,i,i+2,i+3)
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
  return {panel,quad,cap,sheet,block,build}
}
