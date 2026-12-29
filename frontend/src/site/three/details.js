import {
  Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D,
} from 'three'
import { between, edge, rectangle, surfaces, toWorld } from './geometry.js'
import { metres } from '../siteMetrics.js'
import { lettering, noise, textureFor } from './materials.js'

export const stone = '#e8e5dd', metal = '#313c41', trim = '#f6f4ed', wood = '#ae7952', yellow = '#ffbf45'
const blooms = ['#dc9dcc','#b895ce','#f9e5d8','#ebeeba']

// Plan points stay in the native CAD system until the last step. Heights
// are always metres. Batch built surfaces by material, not by object.
export function details(highQuality=false,lights) {
  const leaves = highQuality ? ['#809e67','#5b835d','#37684f','#95a967','#d5ada5'] :
    ['#85a249','#5c8a43','#356c4d','#a5b950','#dbb9bd']
  const layers = new Map()
  const planting = {crown:[],trunk:[],fir:[],shrub:[]}
  const random = noise(570)
  // Each surface appends its own vertices. Keep the runs for a facility
  // together across finishes without splitting the render batches.
  const facilities = new Map()
  let current, letters
  function facility(name,draw) {
    const parent = current
    if (!facilities.has(name)) facilities.set(name,{name,parts:[]})
    current = facilities.get(name)
    draw()
    current = parent
  }
  function layer(name='plain') {
    if (!layers.has(name)) layers.set(name,{surface:surfaces(),runs:[]})
    const {surface,runs} = layers.get(name)
    if (runs.at(-1)?.facility!==current) runs.push({start:surface.vertexCount,facility:current})
    return surface
  }
  function face(ring,heights,tint,finish,uv) {
    layer(finish).quad(ring.map(toWorld),heights,tint,uv)
  }
  function floor(ring,y,tint=trim,finish,scale=5) {
    layer(finish).cap(ring.map(toWorld),y,tint,finish ? ([x,z])=>[x/scale,z/scale] : null)
  }
  function wall(a,b,bottom,top,tint=stone,finish,repeat) {
    const w = repeat ?? Math.hypot(b[0]-a[0],b[1]-a[1])/5
    const h = finish==='glass' ? 1 : (top-bottom)/4
    face([a,b,b,a],[bottom,bottom,top,top],tint,finish,[[0,0],[w,0],[w,h],[0,h]])
  }
  function solid(ring,bottom,top,tint,roof=tint,finish) {
    ring.forEach((a,i)=>wall(a,ring[(i+1)%ring.length],bottom,top,tint,finish))
    floor(ring,top,roof)
    if (bottom>0 || top>0) floor(ring,bottom,tint)
  }
  function box(x,z,r,b,...args) {
    solid(rectangle(x,z,r,b),...args)
  }
  function sign(a,b,low,high,text,tint='#fff6df',lit=false) {
    letters ??= lettering()
    const ratio = edge([a,b],0).length*metres/(high-low)
    face([a,b,b,a],[low,low,high,high],'#ffffff',lit?'brand':'sign',letters.label(text,ratio,tint))
  }
  function marking(a,b,y,height,text,tint='#fffdf1') {
    const {at,length} = edge([a,b],0)
    const r = height/2
    letters ??= lettering()
    face([at(0,r),at(length,r),at(length,-r),at(0,-r)],Array(4).fill(y),'#ffffff','sign',
      letters.label(text,length/height,tint))
  }
  // A sloping rectangular section, used for stair rails and road gradients.
  function beam(a,b,bottom,top,width,tint,rise=0,finish) {
    const {at,length} = edge([a,b],0)
    if (length<.001) return
    const half = width/2
    const ring = [at(0,-half),at(0,half),at(length,half),at(length,-half)]
    const ys = [top,top,top+rise,top+rise]
    face(ring,ys,tint,finish,[[0,0],[width/5,0],[width/5,length/5],[0,length/5]])
    const by = ys.map(y=>y+bottom-top)
    face(ring,by,tint)
    ring.forEach((p,i)=>{
      const j = (i+1)%4, q = ring[j]
      face([p,q,q,p],[by[i],by[j],ys[j],ys[i]],tint)
    })
  }
  function rail(a,b,y=0,rise=0,height=1.12) {
    const {length} = edge([a,b],0)
    const n = Math.ceil(length/1.55)
    for (let i=0;i<=n;i++) {
      const [x,z] = between(a,b,i/n)
      const low = y+i/n*rise
      box(x-.036,z-.036,x+.036,z+.036,low,low+height,metal)
    }
    for (const h of [.23,.63,height]) beam(a,b,y+h-.047,y+h,.064,metal,rise)
  }
  function stairs(a,b,width,from,to,n,flights=1,railing=false) {
    const {at,length} = edge([a,b],0)
    const tread = length/(n+3*(flights-1)), step = (to-from)/n
    let d = 0
    for (let i=1;i<=n;i++) {
      const landing = i<n && i%Math.ceil(n/flights)===0
      const next = d+tread*(landing?4:1)
      const y = from+step*i
      beam(at(d),at(next+.001),from-.025,y,width,'#b8b8b5')
      beam(at(d),at(d+.057),y-.026,y+.006,width,trim)
      if (railing) for (const side of [-1,1]) {
        const u = side*(width/2-.18)
        beam(at(d,u),at(next,u),y+.9,y+.96,.08,metal,step)
        if (i%3===1 || landing) {
          const [x,z] = at(d,u)
          box(x-.04,z-.04,x+.04,z+.04,y-.06,y+.93,metal)
        }
      }
      d = next
    }
  }
  function contact([x,z],base,rx,rz=rx) {
    face(rectangle(x-rx,z-rz,x+rx,z+rz),Array(4).fill(base+.019),'#ffffff','shade',
      [[0,0],[0,1],[1,1],[1,0]])
  }
  function shrub([x,z],base,r,tint,height=r*.73) {
    planting.shrub.push([x,z,base+height*.54,r,height*.69,r*.93,tint])
  }
  function hedge(a,b,y=0,r=.7,flowers=false) {
    const {at,length} = edge([a,b],0)
    const n = Math.ceil(length/(r*.94))
    for (let i=0;i<=n;i++) {
      const s = r*(.8+random()*.36)
      contact(at(length*i/n),y,s*1.22)
      shrub(at(length*i/n,(random()-.5)*s*.42),y,s,leaves[Math.floor(random()*3)],s)
      if (flowers) for (let j=0;j<3;j++)
        shrub(at(length*(i+random()-.5)/n,(random()-.5)*s),y+s*.93,.14*s+.04,blooms[(i+j)%4])
    }
  }
  function tree([x,z],r,species=0,y=0,baked=false) {
    const radius = r*.75
    const high = 1.7+radius*.55
    // Accent the specimen trees and a few of the larger trees along the
    // walks. The same positions must be lit in both quality modes.
    if (lights && (baked ? r>=3.3 && (x+3*z)%9===0 : r>=2.5)) {
      lights.pool([x+.57,z+.52],y+.42,3.3,3.7,1.18)
      lights.pool([x+.91,z+.94],y+high,radius+1.85,4.7,.84)
    }
    planting.trunk.push([x,z,y+high/2,.11,high,.11,'#685744'])
    // Random planting takes its look from its place, not from its turn. Then
    // a tree more or less changes nothing elsewhere.
    const vary = baked ? noise(Math.imul(x,73856093)^Math.imul(z,19349663)) : random
    const tint = new Color(leaves[species]).multiplyScalar(1.08+vary()*.46)
    if (!baked) contact([x,z],y,r*.97)
    if (species===2) {
      for (let i=0;i<5;i++)
        planting.fir.push([x,z,y+high+radius*(.07+i*.46),radius*(1-i*.127),
          radius*(1.55-i*.09),radius*(1-i*.127),tint.clone().multiplyScalar(.86+i*.18)])
    } else {
      planting.crown.push([x,z,y+high+radius*.79,radius*.84,radius*1.12,radius*.85,tint])
      for (let i=0;i<4;i++) {
        const angle = i*1.57+vary()
        const s = radius*(.5+vary()*.24)
        // The smaller outer lobes can reuse the lower-detail shrub mesh.
        planting.shrub.push([x+radius*.62*Math.cos(angle),z+radius*.62*Math.sin(angle),
          y+high+radius*(.15+vary()*.9),s,s*1.17,s,tint.clone().multiplyScalar(.78+vary()*.42)])
      }
    }
  }
  function build() {
    const root = new Group()
    for (const [name,{surface,runs}] of layers) {
      const ink = name==='sign' || name==='brand', shadow = name==='shade'
      const options = {side:DoubleSide,vertexColors:true}
      if (ink) Object.assign(options,{map:letters.map,alphaTest:.32})
      else if (shadow) Object.assign(options,{map:textureFor(name),transparent:true,depthWrite:false})
      else if (name!=='plain') options.map = textureFor(name)
      const material = ink || shadow ? new MeshBasicMaterial(options) : new MeshLambertMaterial(options)
      const mesh = new Mesh(surface.build(),material)
      const {color} = mesh.geometry.attributes
      mesh.userData.runs = runs
      if (!ink && !shadow) runs.forEach(({start,facility},i)=>{
        const end = runs[i+1]?.start ?? color.count
        facility?.parts.push({color,start,end})
      })
      mesh.name = name
      mesh.castShadow = mesh.receiveShadow = !ink && !shadow
      root.add(mesh)
    }
    const transform = new Object3D(), color = new Color()
    // The basements have no planting and never need the leaves.
    const beds = Object.entries(planting).filter(([,items])=>items.length)
    const material = beds.length && new MeshLambertMaterial({vertexColors:true,map:textureFor('leaves')})
    for (const [name,items] of beds) {
      const geo = name==='trunk' ? new CylinderGeometry(.7,1.3,1,6) :
        name==='fir' ? new ConeGeometry(1,1,13,1,true) : new IcosahedronGeometry(1,name==='crown'?1:0)
      const pos = geo.getAttribute('position')
      const values = []
      for (let i=0;i<pos.count;i++) {
        const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i)
        const offset = Math.sin(28*x+43*z+7*y)*.15
        // Equal positions get the same offset, including the UV seam.
        if (name==='crown') pos.setXYZ(i,x*(1+offset),y*(1+offset),z*(1+offset))
        if (name==='fir' && y<0) pos.setXYZ(i,x*(1+offset),y+offset,z*(1+offset))
        const t = 1+.46*y+offset
        values.push(t,t,t)
      }
      geo.setAttribute('color',new Float32BufferAttribute(values,3))
      if ((name==='crown' && !highQuality) || name==='fir') geo.computeVertexNormals()
      // Cull entire planting beds outside the camera and the local shadow
      // frustum. Geometry and material remain shared between these cells.
      const cells = new Map()
      for (const plant of items) {
        const key = Math.floor(plant[0]/148)+8*Math.floor(plant[1]/148)
        if (!cells.has(key)) cells.set(key,[])
        cells.get(key).push(plant)
      }
      for (const cell of cells.values()) {
        const mesh = new InstancedMesh(geo,material,cell.length)
        cell.forEach(([x,z,y,rx,h,rz,tint],i)=>{
          const [u,v] = toWorld([x,z])
          transform.position.set(u,y,v)
          transform.rotation.y = i*1.83
          transform.scale.set(rx,h,rz)
          transform.updateMatrix()
          mesh.setMatrixAt(i,transform.matrix)
          mesh.setColorAt(i,color.set(tint))
        })
        mesh.name = name
        mesh.castShadow = mesh.receiveShadow = true
        root.add(mesh)
      }
    }
    return root
  }
  return {lights,facilities,facility,face,floor,wall,solid,box,beam,sign,marking,rail,stairs,tree,shrub,hedge,contact,build}
}
