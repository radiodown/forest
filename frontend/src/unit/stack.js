import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three'
import { isRail } from './roomSurfaces.js'
import { cut, openingProfile } from './structure.js'

// The outer faces of a home, in plan millimetres. Each has the side it looks
// to along its normal, and the windows, louvres and doors in that face.
export function outerFaces(plan) {
  const {points,runs} = plan.frame
  const n = points.length
  const area = points.reduce((sum,[x,z],i)=>{
    const [r,b] = points[(i+1)%n]
    return sum+x*b-r*z
  },0)
  const faces = points.map(([x,z],i)=>{
    const [r,b] = points[(i+1)%n], {vertical,axis,depth} = runs[i]
    const side = Math.sign(vertical ? b-z : x-r)*Math.sign(area)
    return {vertical,side,axis:axis+side*depth/2,wall:axis,rail:isRail(plan,{...runs[i],exterior:true}),from:vertical?z:x,to:vertical?b:r}
  })
  // Neighbouring faces meet at the corner of their outer surfaces.
  return faces.map((face,i)=>{
    const before = faces[(i+n-1)%n], after = faces[(i+1)%n]
    const a = before.vertical===face.vertical ? face.from : before.axis
    const b = after.vertical===face.vertical ? face.to : after.axis
    const start = Math.min(a,b), end = Math.max(a,b)
    const openings = plan.geometry.openings.filter(o=>o.exterior && o.vertical===face.vertical &&
      Math.abs(o.axis-face.wall)<300 && o.start>=start && o.end<=end)
    return {vertical:face.vertical,side:face.side,axis:face.axis,start,end,openings,rail:face.rail}
  }).filter(face=>face.end>face.start)
}

// The corners of those faces, in the order of the plan.
export function outerRing(plan) {
  const {points,runs} = plan.frame, n = points.length
  const area = points.reduce((sum,[x,z],i)=>sum+x*points[(i+1)%n][1]-points[(i+1)%n][0]*z,0)
  const axes = points.map(([x,z],i)=>{
    const [r,b] = points[(i+1)%n], {vertical,axis,depth} = runs[i]
    return axis+Math.sign(vertical ? b-z : x-r)*Math.sign(area)*depth/2
  })
  return points.flatMap(([x,z],i)=>{
    const k = (i+n-1)%n, vertical = runs[i].vertical
    if (runs[k].vertical!==vertical) return [vertical ? [axes[i],axes[k]] : [axes[k],axes[i]]]
    return vertical ? [[axes[k],z],[axes[i],z]] : [[x,axes[k]],[x,axes[i]]]
  })
}

const plaster = '#f1efe9', frame = '#f7f7f4', pane = '#5d7180', louvre = '#7d878d', shade = '#8d979b'

// The same home on the storeys above and below, as seen when leaning out of
// a window. `storeys` are the heights of the other floors from this one, and
// `light` gives the brightness of a wall by the direction that it faces.
export function homeStack(plan,{storeys,low,high,light}) {
  const position = [], color = [], index = [], tint = new Color()
  function panel({vertical,side,axis},a,b,bottom,top,hex,out=0) {
    if (b-a<1 || top-bottom<1) return
    const at = axis+side*(12+out), first = position.length/3
    const [left,right] = (side>0)===vertical ? [b,a] : [a,b]
    for (const [u,y] of [[left,bottom],[right,bottom],[right,top],[left,top]])
      position.push(...vertical ? [at,y,u] : [u,y,at])
    const toEast = (plan.mirrored ? -1 : 1)*side
    tint.set(hex).multiply(vertical ? light(toEast,0,0) : light(0,0,side))
    for (let i=0;i<4;i++) color.push(tint.r,tint.g,tint.b)
    index.push(first,first+1,first+2,first,first+2,first+3)
  }
  for (const face of outerFaces(plan)) {
    const {start,end} = face
    const ceiling = Math.min(...storeys.filter(y=>y>0),high)
    if (face.rail) {
      // An open balcony between the slabs, in shadow behind its parapet.
      panel(face,start,end,0,cut+35,plaster)
      panel(face,start,end,ceiling-250,ceiling,plaster)
      panel(face,start,end,low,0,plaster)
      panel(face,start,end,ceiling,high,plaster)
      for (const y of storeys) panel(face,start,end,y+cut+35,y+2550,shade,20)
      continue
    }
    const openings = face.openings.map(o=>({...o,span:openingProfile(o,plan)})).sort((a,b)=>a.start-b.start)
    panel(face,start,end,low,0,plaster)
    panel(face,start,end,ceiling,high,plaster)
    // On this floor, leave the actual openings free.
    let from = start
    for (const {start:a,end:b,span:[sill,head]} of openings) {
      panel(face,from,a,0,ceiling,plaster)
      panel(face,a,b,0,sill,plaster)
      panel(face,a,b,head,ceiling,plaster)
      from = b
    }
    panel(face,from,end,0,ceiling,plaster)
    for (const {start:a,end:b,span:[sill,head],kind} of openings) {
      if (kind!=='glass' && kind!=='grille') continue
      const lights = kind==='grille' ? 1 : b-a>2600 ? 3 : 2, width = (b-a-40)/lights
      for (const y of storeys) {
        panel(face,a,b,y+sill,y+head,frame,20)
        for (let i=0;i<lights;i++) panel(face,a+20+i*width+35,a+20+(i+1)*width-35,
          y+sill+60,y+head-60,kind==='grille' ? louvre : pane,40)
      }
    }
  }
  const geometry = new BufferGeometry().setIndex(index)
    .setAttribute('position',new Float32BufferAttribute(position,3))
    .setAttribute('color',new Float32BufferAttribute(color,3))
  // Shaded like the scenery behind it, which is not tone mapped either.
  const mesh = new Mesh(geometry,new MeshBasicMaterial({vertexColors:true,toneMapped:false}))
  if (plan.mirrored) {
    mesh.scale.x = -1
    mesh.position.x = plan.width
  }
  return mesh
}
