import { Matrix4, Mesh, Ray } from 'three'

// A layer is one buffer of up to several ten thousand triangles, but they
// were added piece by piece, so neighbours in the index are neighbours in
// the room. Bound them in short runs and test only the runs a ray crosses.
const run = 96*3
const margin = .01

function bounds({index,attributes:{position}}) {
  const boxes = new Float32Array(Math.ceil(index.count/run)*6)
  for (let b=0,start=0; start<index.count; b+=6,start+=run) {
    boxes.fill(Infinity,b,b+3)
    boxes.fill(-Infinity,b+3,b+6)
    for (let i=start; i<Math.min(index.count,start+run); i++) {
      const v = index.getX(i)*3
      for (let a=0;a<3;a++) {
        const p = position.array[v+a]
        if (p<boxes[b+a]) boxes[b+a] = p
        if (p>boxes[b+3+a]) boxes[b+3+a] = p
      }
    }
  }
  return boxes
}

function crosses(boxes,b,origin,direction) {
  let near = 0, far = Infinity
  for (let a=0;a<3;a++) {
    const low = boxes[b+a]-margin-origin[a], high = boxes[b+3+a]+margin-origin[a]
    if (direction[a]===0) {
      if (low>0 || high<0) return false
      continue
    }
    const s = low/direction[a], t = high/direction[a]
    near = Math.max(near,Math.min(s,t))
    far = Math.min(far,Math.max(s,t))
    if (near>far) return false
  }
  return true
}

const cache = new WeakMap()
const ray = new Ray(), inverse = new Matrix4()

// Drop-in Mesh.raycast for a mesh whose positions never change. The hits
// come from three itself, limited to those runs, and are the same.
export function raycastRuns(raycaster,hits) {
  const {geometry} = this
  if (!cache.has(geometry)) cache.set(geometry,bounds(geometry))
  const boxes = cache.get(geometry)
  ray.copy(raycaster.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert())
  const origin = ray.origin.toArray(), direction = ray.direction.toArray()
  for (let b=0; b<boxes.length; b+=6) {
    if (!crosses(boxes,b,origin,direction)) continue
    const first = b
    while (b+6<boxes.length && crosses(boxes,b+6,origin,direction)) b+=6
    geometry.setDrawRange(first/6*run,((b-first)/6+1)*run)
    Mesh.prototype.raycast.call(this,raycaster,hits)
  }
  geometry.setDrawRange(0,Infinity)
}
