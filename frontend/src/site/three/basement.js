import {
  BoxGeometry, Color, Group, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, ShapeGeometry,
} from 'three'
import fixtures from '../cad/fixtures.json' with {type:'json'}
import amenities from '../cad/amenities.json' with {type:'json'}
import { metres } from '../siteMetrics.js'
import { details, metal, stone, trim } from './details.js'
import { between, contains, rectangle, toWorld } from './geometry.js'
import { parkingColors } from './materials.js'
import { parking, paths } from './parking.js'
import { planShape } from './places.js'
import { clubhouse, zones } from './clubhouse.js'

// Finished floors, not the top of the structural slab. The B2 garage
// finish is 150 mm above its slab. All heights relative to FH +16.30.
export const garage = {B1:-5.4,B2:-8.65}

// Use an actual entrance anchor, not the average of several openings,
// which can land in a parking aisle or the space between the wings.
export function entryPoint(level,id,anchor) {
  const doors = amenities[level].door.filter(([n])=>String(n)===id).map(([,x,z])=>toWorld([x,z]))
  const distance = ([x,z])=>Math.hypot(x-anchor.x,z-anchor.z)
  return doors.sort((a,b)=>distance(a)-distance(b))[0]
}

// A5-1010 and A5-1001. Inside faces of the two side walls, approximate
// ends of the gradient, then the end wall visible on each cutaway.
export const ramps = [
  [316.32,325.44,461.8,492.8,485.12,465.71],
  [556.68,565.26,461.8,492.8,485.12,465.71],
  [813.27,821.85,539.03,570.03,562.37,542.93],
  [841.8,850.38,441.3,410.3,418.01,437.45],
  [591.99,600.57,441.3,410.3,418.01,437.45],
  [257.52,266.61,441.3,410.3,418.01,437.45],
]

export function basementShape(level) {
  const holes = zones(level).map(({ring})=>ring)
  if (level==='B1') for (const [x,r,start,,end] of ramps)
    holes.push(rectangle(x,start,r,end))
  return planShape(fixtures[level],holes)
}

function drive(m,row,index,upper) {
  const [x,r,start,end,back1,back2] = row
  const z = upper ? start : back2, b = upper ? back1 : end
  const height = v=>garage.B1+(garage.B2-garage.B1)*(v-start)/(end-start)+.03
  const y = height(z), rise = height(b)-y, center = (x+r)/2
  const top = garage.B1+.05
  m.beam([center,z],[center,b],y-.18,y,r-x,trim,rise,'asphalt')
  m.beam([center,z],[center,b],y,y+.016,.14,'#ffd066',rise)
  for (const u of [x+.19,r-.19]) {
    m.beam([u,z],[u,b],y-.08,y+.21,.35,stone,rise)
    m.beam([u,z],[u,b],y+.21,y+.225,.35,'#f5b845',rise)
  }
  for (const u of [x,r]) {
    if (upper) m.face([[u,z],[u,b],[u,b],[u,z]],[y-.2,y+rise-.2,top,top],'#8f9696')
    m.beam([u,z],[u,b],y+.36,y+.46,.07,metal,rise)
    for (let i=0;i<=10;i++) {
      const v = z+(b-z)*i/10
      m.box(u-.045,v-.045,u+.045,v+.045,height(v),height(v)+.43,metal)
    }
  }
  if (upper) m.wall([x,b],[r,b],y+rise-.15,top,'#293037')
  const dir = Math.sign(b-z)
  for (const d of [-1,1]) {
    const u = center+(r-x)*.23*d*dir
    const tip = (z+b)/2+dir*d*1.36
    for (const [offset,len] of [[0,3.32],[.76,1],[-.76,1]]) {
      const v = tip-len*d*dir
      m.beam([u,tip],[u+offset,v],height(tip)+.015,height(tip)+.035,.19,trim,height(v)-height(tip))
    }
  }
  const v = upper ? b : z
  const floor = garage[upper?'B1':'B2']
  m.box(x,v-.14,r,v+.14,floor,floor+1.22,'#344e58')
  for (const d of [-1,1]) {
    const p = v+.15*d
    m.sign([center-2.15*d,p],[center+2.15*d,p],floor+.25,floor+1.05,'R'+(index+1)+'   '+(upper?'B2':'B1'))
  }
}

// Reuse one unit cube for each of the many repeated structural parts.
// Heights are a section cut for legibility, not full ceiling heights.
export function structure(cad,level) {
  const blocks = [], deck = garage[level]
  const sunkenFloors = zones(level)
  function base(x,z) {
    if (x<397 || x>532 || z<328 || z>407) return deck
    return sunkenFloors.find(({ring})=>contains(ring,[x,z]))?.y ?? deck
  }
  function add(x,z,w,h,d,y,color,angle=0) {
    blocks.push([x,z,w,h,d,y,color,angle])
  }
  function stroke([x,z],[r,b],h,w,color,min) {
    const length = Math.hypot(r-x,b-z)
    if (length<min) return
    const u = (x+r)/2, v = (z+b)/2
    const y = base(u,v)
    add(u,v,length,h<.1?h:h+deck-y,w,y,color,Math.atan2(z-b,r-x))
  }
  for (const line of paths(cad.walls)) {
    for (let i=1;i<line.length;i++) stroke(line[i-1],line[i],1.32,.21,'#e5e5dc',.36)
  }
  for (const line of paths(cad.stairs)) {
    if (line.some(p=>!contains(fixtures[level],p))) continue
    for (let i=1;i<line.length;i++) stroke(line[i-1],line[i],.043,.095,'#5e7277',.35)
  }
  for (const line of paths(cad.columns)) {
    if (line.length<4) {
      stroke(line[0],line[1],2.2,.12,'#e1e2df',.15)
      continue
    }
    const [[x,z],[a,b],[u,v]] = line
    const w = Math.hypot(a-x,b-z), d = Math.hypot(u-a,v-b)
    const mid = between(line[0],line[2],.5), angle = Math.atan2(z-b,a-x)
    const y = base(...mid)
    add(...mid,w,2.2+deck-y,d,y,'#f2eee2',angle)
    add(...mid,w+.012,.52,d+.012,deck+1.27,level==='B1'?'#1a807f':'#436196',angle)
    add(...mid,w+.02,.28,d+.02,y,'#445258',angle)
  }
  const storageStart = blocks.length
  if (cad.storage) for (const [[x,z],,[r,b]] of paths(cad.storage)) {
    const u = (x+r)/2, v = (z+b)/2
    add(u,v,r-x-.12,1.56,b-z-.12,deck,'#955f6d')
    add(u,v,r-x-.09,.085,b-z-.09,deck+1.56,parkingColors.storage)
  }
  const mesh = new InstancedMesh(new BoxGeometry(),new MeshLambertMaterial(),blocks.length)
  const transform = new Object3D(), tint = new Color()
  blocks.forEach(([x,z,w,h,d,y,color,angle],i)=>{
    const [u,v] = toWorld([x,z])
    transform.position.set(u,y+h/2,v)
    transform.rotation.y = angle
    transform.scale.set(w*metres,h,d*metres)
    transform.updateMatrix()
    mesh.setColorAt(i,tint.set(color))
    mesh.setMatrixAt(i,transform.matrix)
  })
  // Each locker consists of a body and lid. Both pick the same locker.
  const color = mesh.instanceColor
  let locker
  mesh.userData.storageAt = index=>{
    if (index<storageStart) return
    const start = index-(index-storageStart)%2
    if (locker?.start!==start) locker = {name:'세대창고',start,parts:[{color,start,end:start+2}]}
    return locker
  }
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

export function basement(level,cad) {
  const upper = level==='B1'
  const y = garage[level], root = new Group()
  const floor = new Mesh(new ShapeGeometry(basementShape(level)),new MeshLambertMaterial({color:'#728187'}))
  floor.rotation.x = -Math.PI/2
  floor.position.y = y
  floor.receiveShadow = true
  const m = details()
  const ring = fixtures[level]
  ring.forEach((p,i)=>m.wall(p,ring[(i+1)%ring.length],y-.52,y,'#899191'))
  parking(m,cad,y+.016)
  for (const [n,x,z] of amenities[level].door) m.facility(n+'동 출입구',()=>{
    m.floor(rectangle(x-1.29,z-.65,x+1.29,z+.65),y+.054,upper?'#175f5b':'#334e7e')
    m.marking([x-1.06,z],[x+1.06,z],y+.069,1.04,String(n))
  })
  ramps.forEach((r,i)=>m.facility('주차장 경사로 '+(i+1),()=>drive(m,r,i,upper)))
  clubhouse(m,level,y)
  root.add(floor,structure(cad,level),m.build())
  return root
}
