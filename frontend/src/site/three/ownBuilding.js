import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { getPlan } from '../../plan/catalog.js'
import { outerFaces, outerRing } from '../../unit/stack.js'
import { heights } from '../amenities.js'
import envelopes from '../cad/envelopes.json' with { type:'json' }
import { metres } from '../siteMetrics.js'
import { contains, edge, between, outside, toWorld } from './geometry.js'
import { floorBase, homeWindow } from './towers.js'

// From the site to the axes of a home's own model and back, both in metres:
// +z leaves through the living-room window. The type plan and the building
// come from different drawings, but both record the window frames. Start
// from the living-room window and keep the match that explains the most
// frames by their place, width and side. A bare outline is ambiguous: it
// still fits when the home slides along a straight facade.
export function placeHome(plan,home) {
  // An open balcony has a railing in place of the exterior window.
  // Use the same unit's glazed facade only for registration. Its actual
  // balcony and wall geometry still come from the selected plan.
  if (!plan.expanded) return placeHome(getPlan(plan.typeId,true,plan.mirrored),home)
  const {position,normal:[nx,nz],width} = homeWindow(home)
  const {ring,windows} = envelopes[home.buildingId].find(step=>step.top>=home.floor)
  const turn = ([x,z])=>[x*nz-z*nx,x*nx+z*nz]
  const from = turn([position.x,position.z])
  const frames = windows.map(([index,offset,wide])=>{
    const {at,normal} = edge(ring,index), [x,z] = turn(toWorld(at(offset+wide/2)))
    return {x:x-from[0],z:z-from[1],width:wide*metres,out:turn(normal).map(Math.round).join()}
  })
  const own = outerFaces(plan).flatMap(({vertical,side,axis,openings})=>
    openings.filter(o=>o.kind==='glass').map(o=>{
      const mid = (o.start+o.end)/2, [x,z] = vertical ? [axis,mid] : [mid,axis]
      const out = vertical ? [plan.mirrored ? -side : side,0] : [0,side]
      return {x:(plan.mirrored ? plan.width-x : x)/1000,z:z/1000,width:(o.end-o.start)/1000,out:out.join()}
    }))
  // How far each window of the plan is from a frame like it.
  const compare = (dx,dz)=>own.map(w=>frames.filter(f=>f.out===w.out)
    .map(f=>({x:w.x-dx-f.x,z:w.z-dz-f.z,width:w.width-f.width}))
    .map(d=>({...d,miss:Math.hypot(d.x,d.z)+Math.abs(d.width)/2}))
    .reduce((a,b)=>b.miss<a.miss ? b : a,{miss:1.5}))
  const error = found=>found.reduce((sum,{miss})=>sum+Math.min(1.5,miss),0)
  let best
  for (const w of own) {
    if (w.out!=='0,1' || Math.abs(w.width-width)>.5) continue
    const found = compare(w.x,w.z)
    if (!best || error(found)<error(best.found)) best = {found,x:w.x,z:w.z}
  }
  // Share what is left evenly between the windows that were found.
  const near = best.found.filter(({miss})=>miss<.6)
  const [dx,dz] = ['x','z'].map(k=>best[k]+near.reduce((sum,d)=>sum+d[k],0)/Math.max(1,near.length))
  return {
    misses:best.found.map(({miss})=>miss),
    toHome(point) {
      const [x,z] = turn(point)
      return [x-from[0]+dx,z-from[1]+dz]
    },
    toSite([x,z]) {
      const u = x+from[0]-dx, v = z+from[1]-dz
      return [u*nz+v*nx,v*nz-u*nx]
    },
  }
}

// The distance from a point to a wall, and the place on it that is closest.
function closest(p,a,b) {
  const u = b[0]-a[0], v = b[1]-a[1]
  const t = Math.max(0,Math.min(1,((p[0]-a[0])*u+(p[1]-a[1])*v)/(u*u+v*v || 1)))
  const at = between(a,b,t)
  return [Math.hypot(p[0]-at[0],p[1]-at[1]),at]
}

const onRing = (ring,p,q)=>ring.some((a,i)=>[p,q].every(at=>closest(at,a,ring[(i+1)%ring.length])[0]<.01))

// The rest of a home's building, in millimetres in the axes of its model.
// Leave out the walls of its own stack, which the viewer draws from the
// plan, with the fins between their windows, and whatever falls inside the
// home.
// The outline of the building closes some recesses of the plan, so its walls
// can stand up to `ahead` in front of those of the home.
const behind = .7, ahead = 1.5, sliver = .6
export function restOfBuilding(geometry,plan,home,light) {
  const {position,uv,color,normal} = geometry.attributes, {array} = geometry.index
  const {toHome:place} = placeHome(plan,home), base = floorBase(home.floor,home.buildingId)
  const [ox,oz] = place([0,0])
  const levels = envelopes[home.buildingId].map(({top})=>floorBase(top+1,home.buildingId))
  const across = x=>plan.mirrored ? plan.width-x : x
  const ring = outerRing(plan).map(([x,z])=>[across(x)/1000,z/1000])
  const faces = outerFaces(plan).map(({vertical,side,axis,start,end})=>vertical ?
    {out:[plan.mirrored ? -side : side,0],at:across(axis)/1000,start:start/1000,end:end/1000} :
    {out:[0,side],at:axis/1000,start:Math.min(across(start),across(end))/1000,end:Math.max(across(start),across(end))/1000})
  const at = i=>place([position.getX(i),position.getZ(i)])
  const alongside = ([x,z],{out:[nx,nz],at,start,end})=>{
    const gap = x*nx+z*nz-at*(nx+nz), along = nx ? z : x
    return gap>-behind && gap<ahead && along>start && along<end
  }
  const rings = envelopes[home.buildingId].map(({ring})=>ring.map(p=>place(toWorld(p)))), ends = []
  const points = [], uvs = [], colors = [], index = [], tint = new Color()
  function vertex(i,j=i,t=0,drop=0) {
    const mix = (attribute,get)=>attribute[get](i)*(1-t)+attribute[get](j)*t
    const [x,z] = place([mix(position,'getX'),mix(position,'getZ')])
    points.push(x*1000,(mix(position,'getY')-base-drop)*1000,z*1000)
    uvs.push(mix(uv,'getX'),mix(uv,'getY'))
    const [u,v] = place([normal.getX(i),normal.getZ(i)])
    tint.fromBufferAttribute(color,i).multiply(light(u-ox,normal.getY(i),v-oz))
    colors.push(tint.r,tint.g,tint.b)
  }
  for (let i=0;i<array.length;i+=3) {
    const [a,b,c,d,e,f] = array.slice(i,i+6)
    const [p,q] = [at(a),at(b)], length = Math.hypot(q[0]-p[0],q[1]-p[1])
    const same = (k,point)=>Math.hypot(...at(k).map((n,axis)=>n-point[axis]))<1e-3
    const upright = f!==undefined && a===d && c===e && length>1e-3 &&
      position.getY(a)===position.getY(b) && same(c,q) && same(f,p)
    if (!upright) {
      // Terraces and roofs lie just under the floor of the home, but the
      // kerbs on them keep their height. The kerb around a terrace would
      // cross the rooms that extend over it.
      const first = points.length/3, high = position.getY(a)-base
      const drop = levels.some(y=>Math.abs(y-position.getY(a))<.05) ? .1 : 0
      const corners = [at(a),at(b),at(c)]
      if (high>.15 && high<2.4 && corners.some((p,k)=>[.1,.3,.5,.7,.9].some(t=>
        contains(ring,p.map((n,axis)=>n+(corners[(k+1)%3][axis]-n)*t))))) continue
      for (const k of [a,b,c]) vertex(k,k,0,drop)
      index.push(first,first+1,first+2)
      continue
    }
    i += 3
    const middle = [(p[0]+q[0])/2,(p[1]+q[1])/2]
    if (length<sliver && faces.some(face=>alongside(middle,face))) continue
    const along = [(q[0]-p[0])/length,(q[1]-p[1])/length]
    let free = outside(ring,p,q)
    for (const face of faces) {
      const {out:[nx,nz]} = face
      // Panels face to the right of their direction, seen from above.
      if (nz*along[0]-nx*along[1]<.99) continue
      const gap = p[0]*nx+p[1]*nz-face.at*(nx+nz)
      if (gap<-behind || gap>ahead) continue
      const [from,to] = [face.start,face.end]
        .map(n=>nx ? (n-p[1])/(q[1]-p[1]) : (n-p[0])/(q[0]-p[0])).sort((a,b)=>a-b)
      free = free.flatMap(([l,r])=>[[l,Math.min(r,from)],[Math.max(l,to),r]])
    }
    for (const [from,to] of free) {
      if (to-from<1 && (to-from)*length<sliver) continue
      const first = points.length/3
      for (const [k,j,t] of [[a,b,from],[a,b,to],[f,c,to],[f,c,from]]) vertex(k,j,t)
      index.push(first,first+1,first+2,first,first+2,first+3)
      if (rings.some(ring=>onRing(ring,p,q))) {
        const low = position.getY(a), high = position.getY(f)
        ends.push({corners:[[a,b,from],[f,c,from]],low,high,at:between(p,q,from)},
          {corners:[[a,b,to],[f,c,to]],low,high,at:between(p,q,to)})
      }
    }
  }
  // The outline and the plan are seldom in line where they meet. Carry each
  // loose end of a wall on to the nearest wall of the home.
  for (const end of ends) {
    if (ends.some(o=>o!==end && o.low<end.high && o.high>end.low && Math.hypot(o.at[0]-end.at[0],o.at[1]-end.at[1])<.01)) continue
    const [gap,to] = ring.map((a,i)=>closest(end.at,a,ring[(i+1)%ring.length])).reduce((a,b)=>b[0]<a[0] ? b : a)
    if (gap<.005 || gap>sliver) continue
    const first = points.length/3
    for (const corner of end.corners) {
      vertex(...corner)
      vertex(...corner)
      points[points.length-3] = to[0]*1000
      points[points.length-1] = to[1]*1000
    }
    for (const [a,b,c] of [[0,1,3],[0,3,2],[1,0,2],[1,2,3]]) index.push(first+a,first+b,first+c)
  }
  return new BufferGeometry().setIndex(index)
    .setAttribute('position',new Float32BufferAttribute(points,3))
    .setAttribute('color',new Float32BufferAttribute(colors,3))
    .setAttribute('uv',new Float32BufferAttribute(uvs,2))
}

// Heights in millimetres from the floor of a home to the other storeys of
// its stack, the roof above them and the ground.
export function stackHeights(home) {
  const id = home.buildingId, steps = envelopes[id]
  const {position,normal} = homeWindow(home)
  const inside = [position.x-normal[0]*3,position.z-normal[1]*3]
  const step = steps.findLast(step=>contains(step.ring.map(toWorld),inside))
  const base = floorBase(home.floor,id), mm = y=>Math.round((y-base)*1000)
  const floors = Array.from({length:step.top},(_,i)=>i+1).filter(floor=>floor!==home.floor)
  return {storeys:floors.map(floor=>mm(floorBase(floor,id))),low:mm(0),
    high:mm(step===steps.at(-1) ? heights[id] : floorBase(step.top+1,id))}
}
