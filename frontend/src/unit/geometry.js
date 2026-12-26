import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, Float32BufferAttribute,
  Mesh, Quaternion, Shape, ShapeGeometry, SphereGeometry, TubeGeometry, Vector3,
} from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { finish } from './materials.js'
import { raycastRuns } from './picking.js'

const up = new Vector3(0,1,0)
const reflective = new Set(['mirror','frosted','cabinetGlass','blackGlass'])

// Materials shared by furniture and equipment. Change a colour here to
// change it everywhere. Finishes chosen by the buyer are in finishes.js.
export const paint = {
  wall:['#f7f3ed','wall'], trim:'#fffdf7', seam:'#968b80', frame:'#d8d3c8',
  stone:['#fcfaf6','stone'],
  wood:['#735441','walnut'], dark:['#493329','walnut'], ivory:['#f6f1ea','linen'],
  steel:['#bec0bd','metal'], black:'#282423', glow:['#fff7e6','light'],
  mirror:['#c1cecf','mirror'], glass:['#ffffff','frosted'],
  // Warm strips under shelves and cabinets, ceiling coves and downlights.
  led:['#ffe7bc','light'], cove:['#fff3dd','light'], downlight:['#fff5ea','light'],
  // Bathroom fittings, door levers and their edges.
  nickel:['#99928a','metal'], lever:['#cecdc8','satin'], leverEdge:['#979590','satin'],
  // Appliance trim, display cabinet frames and home network devices.
  bronze:['#64534a','metal'], darkBronze:['#57453a','metal'], graphite:['#332e2a','metal'],
  device:['#44454a','satin'], deviceEdge:['#82848a','satin'],
}

// The LED rim of a bedroom light shares its diffuser. Cove lights have
// their own continuous strip shader, not a solid rectangular light.
const diffusers = new Set([paint.glow,paint.downlight])

// Same shape as three's RoundedBoxGeometry, which also derives texture
// coordinates that these surfaces never use. Work out the directions of a
// unit box once per level of rounding, then only scale them to each size.
const roundedUnits = new Map()
function roundedUnit(segments) {
  if (roundedUnits.has(segments)) return roundedUnits.get(segments)
  const n = 2*segments+1
  const box = mergeVertices(new BoxGeometry(1,1,1,n,n,n).deleteAttribute('uv').deleteAttribute('normal'))
  const signs = Array.from(box.attributes.position.array,Math.sign)
  const normals = []
  for (let i=0; i<signs.length; i+=3) {
    const normal = new Vector3().fromArray(box.attributes.position.array,i)
      .addScaledVector(new Vector3().fromArray(signs,i),-.5/n).normalize()
    normals.push(...normal)
  }
  const unit = {index:Array.from(box.index.array),signs,normals}
  roundedUnits.set(segments,unit)
  return unit
}
export function roundedBox(w,h,d,segments,radius) {
  const {index,signs,normals} = roundedUnit(segments)
  const r = Math.min(w/2,h/2,d/2,radius), half = [w/2-r,h/2-r,d/2-r]
  return new BufferGeometry().setIndex(index)
    .setAttribute('position',new Float32BufferAttribute(signs.map((sign,i)=>half[i%3]*sign+normals[i]*r),3))
    .setAttribute('normal',new Float32BufferAttribute(normals,3))
}

// Place boxes along a wall: u runs along it and v away from its back. Every
// cabinet run uses this, so furniture is drawn once for all four directions.
export function alongWall({x,z,vertical,flip=false,depth=0}) {
  return (part,u,v,y,w,d,h,...rest)=>{
    if (flip) v=depth-v-d
    if (vertical) return part.box(x+v,z+u,y,d,w,h,...rest)
    return part.box(x+u,z+v,y,w,d,h,...rest)
  }
}

// Author in plan order (x, z, elevation), in mm. Dimensions follow the same
// order. Each switchable layer becomes a single static buffer on the GPU.
export function batch(lamps) {
  const pieces = [], occluders = [], obstacles = [], panes = []
  const ranges=[]
  let offset=0

  function add(geometry, paint, shade = true) {
    const [hex, name='plain', swatch=-1,,slot] = Array.isArray(paint) ? paint : [paint]
    const color = new Color(hex)
    if (name!=='leaf') geometry.deleteAttribute('uv')
    // Extrusions arrive without an index. Weld their
    // identical corners so every piece in a layer shares its vertices.
    const geo = geometry.index ? geometry : mergeVertices(geometry)
    const count = geo.attributes.position.count
    if (slot) ranges.push({slot,start:offset,end:offset+count})
    offset+=count
    const rgb = new Float32Array(count*3)
    for (let i=0; i<count; i++) color.toArray(rgb,3*i)
    geo.setAttribute('color',new Float32BufferAttribute(rgb,3))
    geo.setAttribute('surface',new Float32BufferAttribute(new Float32Array(count).fill(finish[name]),1))
    geo.setAttribute('swatch',new Float32BufferAttribute(new Float32Array(count).fill(swatch),1))
    pieces.push(geo)
    if (lamps && diffusers.has(paint)) {
      geo.computeBoundingBox()
      const {min,max}=geo.boundingBox
      lamps.push({x:(min.x+max.x)/2,y:min.y,z:(min.z+max.z)/2,w:max.x-min.x,d:max.z-min.z})
    }
    if (shade && name!=='light') {
      geo.computeBoundingBox()
      const {min,max} = geo.boundingBox
      if (Math.min(max.x-min.x,max.y-min.y,max.z-min.z)>25)
        occluders.push([min.toArray(),max.toArray()])
    }
  }
  function box(x,z,y,w,d,h,paint,r=0,rotation) {
    const geo = r ? roundedBox(w,h,d,r>25?3:1,r) : new BoxGeometry(w,h,d)
    if (rotation) geo.applyQuaternion(rotationQuaternion(rotation))
    // Upright sheets of glass and mirror get a live reflection. The upper
    // kitchen doors only turn to glass with one of their finishes.
    if (!rotation && Math.min(w,d)<=24 && Math.max(w,d)>=100 && h>=100 &&
        (reflective.has(paint[1]) || paint[4]==='upperDoor'))
      panes.push({box:[x,y,z,w,h,d],inset:r,vertex:offset})
    add(geo.translate(x+w/2,y+h/2,z+d/2),paint)
    return geo
  }
  function oval(x,z,y,w,d,h,paint,rotation) {
    const geo = new SphereGeometry(1,14,10).scale(w/2,h/2,d/2)
    if (rotation) geo.applyQuaternion(rotationQuaternion(rotation))
    add(geo.translate(x,y,z),paint,false)
  }
  function round(x,z,y,r,h,paint,top=r) {
    const geo = new CylinderGeometry(top,r,h,r>90?40:16)
    add(geo.translate(x,y+h/2,z),paint,false)
    // A rectangular proxy under a round table leaves sharp square corners.
    if (h>25 && r>40) {
      const radius=(r+top)/2
      const step=radius/8
      for (let i=-8;i<8;i++) {
        const half=Math.sqrt(radius**2-((i+.5)*step)**2)
        occluders.push([[x-half,y,z+i*step],[x+half,y+h,z+(i+1)*step]])
      }
    }
  }
  function rod(x,z,y,ex,ez,ey,r,paint,top=r,segments=10) {
    const dir = new Vector3(ex-x,ey-y,ez-z)
    const geo = new CylinderGeometry(top,r,dir.length(),segments)
    geo.applyQuaternion(new Quaternion().setFromUnitVectors(up,dir.normalize()))
    add(geo.translate((x+ex)/2,(y+ey)/2,(z+ez)/2),paint,false)
    if (y<=12 && ey>150) occluders.push([[x-30,y,z-30],[x+30,ey,z+30]])
  }
  function tube(points,r,paint) {
    const curve=new CatmullRomCurve3(points.map(([x,z,y])=>new Vector3(x,y,z)))
    add(new TubeGeometry(curve,32,r,10),paint,false)
  }
  function outline(points) {
    const shape = new Shape()
    points.forEach(([x,z],i) => i ? shape.lineTo(x,-z) : shape.moveTo(x,-z))
    shape.closePath()
    return shape
  }
  function polygon(points,y,h,paint,hole,holes=[]) {
    const shape=outline(points)
    if (hole) shape.holes.push(outline(hole))
    for (const ring of holes) shape.holes.push(outline(ring))
    const geo = h ? new ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}) : new ShapeGeometry(shape)
    add(geo.rotateX(-Math.PI/2).translate(0,y,0),paint,false)
  }
  // Join rounded sections from the outer skirt over the rim to the drain.
  // Elevation, width, depth, front radius and optional hinge-end radius.
  function bowl(x,z,sections,paint) {
    const vertices=[], indices=[]
    let ring
    for (const [y,w,d,front,back=front] of sections) {
      ring=[]
      for (let corner=0;corner<4;corner++) {
        const right=corner===0 || corner===3
        const r=right?front:back
        const a=x+(right?1:-1)*(w/2-r)
        const b=z+(corner<2 ? 1 : -1)*(d/2-r)
        for (let i=0;i<=8;i++) {
          const angle=(corner+i/8)*Math.PI/2
          ring.push([a+r*Math.cos(angle),b+r*Math.sin(angle)])
        }
      }
      const start=vertices.length/3, count=ring.length
      for (let i=0;i<count;i++) {
        vertices.push(ring[i][0],y,ring[i][1])
        if (!start) continue
        const a=start+i,b=start+(i+1)%count
        indices.push(a-count,a,b, a-count,b,b-count)
      }
    }
    const mesh=new BufferGeometry()
    mesh.setAttribute('position',new Float32BufferAttribute(vertices,3))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    add(mesh,paint,false)
    polygon(ring,sections.at(-1)[0],0,paint)
  }
  function block(x,z,w,d) { obstacles.push([x,z,w,d]) }
  // Split an orthogonal outline at each step in the wall so shadows and
  // walking clearance follow exactly the same edges as the 2D drawing.
  function footprint(points,h) {
    const levels = [...new Set(points.map(([,z])=>z))].sort((a,b)=>a-b)
    for (let j=1;j<levels.length;j++) {
      const top=levels[j-1], bottom=levels[j], xs=[]
      for (let k=0;k<points.length;k++) {
        const [x,z]=points[k], next=points[(k+1)%points.length][1]
        if (Math.min(z,next)<=top && Math.max(z,next)>=bottom) xs.push(x)
      }
      xs.sort((a,b)=>a-b)
      for (let k=0;k<xs.length;k+=2) {
        block(xs[k],top,xs[k+1]-xs[k],bottom-top)
        if (h) occluders.push([[xs[k],0,top],[xs[k+1],h,bottom]])
      }
    }
  }
  function mesh(material) {
    // Door leaves and window profiles provide their own film coordinates.
    // Handles use the second channel for contact shadows.
    const keys=pieces.some(geo=>geo.attributes.uv)?['uv']:[]
    if (pieces.some(geo=>geo.attributes.uv1)) keys.push('uv1')
    for (const key of keys) for (const geo of pieces) if (!geo.attributes[key])
      geo.setAttribute(key,new Float32BufferAttribute(new Float32Array(geo.attributes.position.count*2),2))
    const geometry = mergeGeometries(pieces)
    pieces.length = 0
    const item = new Mesh(geometry,material)
    item.userData = {occluders,obstacles,ranges,panes}
    item.raycast = raycastRuns
    return item
  }
  return {add,box,oval,round,rod,tube,polygon,bowl,block,footprint,mesh,occluders,
    get empty() { return pieces.length===0 }}
}

// Keep the buffers, camera, door positions and collision geometry in place.
// Update even hidden parts, so cutaways and upper walls always agree.
export function repaint(mesh,finishes) {
  const {ranges}=mesh.userData
  if (!ranges.length) return
  const {surface,swatch,color}=mesh.geometry.attributes
  const tint=new Color()
  let first=Infinity,last=0
  for (const {slot,start,end} of ranges) {
    const [hex,kind,index]=finishes[slot]
    if (swatch.getX(start)===index && surface.getX(start)===finish[kind]) continue
    tint.set(hex)
    for (let i=start;i<end;i++) color.setXYZ(i,tint.r,tint.g,tint.b)
    surface.array.fill(finish[kind],start,end)
    swatch.array.fill(index,start,end)
    first=Math.min(first,start)
    last=Math.max(last,end)
  }
  if (!last) return
  // A hidden mesh may be repainted many times before the next GPU upload.
  // Keep one range covering both pending and newly changed vertices.
  for (const attr of [surface,swatch,color]) {
    const pending=attr.updateRanges[0]
    const start=Math.min(first*attr.itemSize,pending?.start??Infinity)
    const end=Math.max(last*attr.itemSize,pending?pending.start+pending.count:0)
    attr.clearUpdateRanges()
    attr.addUpdateRange(start,end-start)
    attr.needsUpdate=true
  }
}

function rotationQuaternion(rotation) {
  return new Quaternion().setFromEuler(new Euler(...rotation))
}
