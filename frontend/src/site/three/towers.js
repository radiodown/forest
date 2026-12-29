import { CanvasTexture, Mesh, MeshBasicMaterial, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three'
import { heights } from '../amenities.js'
import envelopes from '../cad/envelopes.json' with { type:'json' }
import cad from '../cad/amenities.json' with { type:'json' }
import { facade, metres } from '../siteMetrics.js'
import { contains, edge, outside, rectangle, surfaces, toPlan, toWorld } from './geometry.js'

// Only the shadow camera includes this layer. Hidden foreground towers
// still shade the site but cost no facade pass or pointer intersections.
export const shadowOnly = 1

// Architectural sections, heights from GL. The first residential slab
// is 650 mm above grade. Seven towers have two taller top storeys.
export function floorBase(floor,id) {
  if (floor===1) return .65
  const top = envelopes[id]?.at(-1).top
  const extra = heights[id]-(4.2+(top-1)*2.8)
  const tall = extra>.7 ? .4*Math.max(0,floor-top+1) : 0
  return 4.2+(floor-2)*2.8+tall
}

// Each A-ELEV footprint is recorded once, on the step where its shaft ends.
export function liftShafts(id) {
  return envelopes[id].flatMap(({top,lifts})=>lifts.map(([x,y,r,b])=>({
    ring:rectangle(...toWorld([x,y]),...toWorld([r,b])),
    floors:Array.from({length:top+1},(_,i)=>floorBase(i+1,id)),
  })))
}

function liftGeometry(shafts) {
  const mesh = surfaces()
  for (const {ring,floors} of shafts) {
    const base = floors[0], roof = floors.at(-1)
    const slabs = floors.slice(1,-1)
    // Dark rails separate adjoining shafts, with a band at each slab.
    ring.forEach((a,i)=>{
      const {at,length,normal} = edge(ring,i)
      const b = at(length)
      const tint = normal[0] ? '#08dcb9' : '#54ffdd'
      mesh.panel(a,at(.16),base,roof,'#005066')
      mesh.panel(at(.16),at(length-.16),base,roof,tint)
      mesh.panel(at(length-.16),b,base,roof,'#005066')
      for (const y of slabs) mesh.panel(at(.16,.02),at(length-.16,.02),y-.14,y,'#018b95')
      for (const y of [base,roof-.48]) mesh.panel(at(0,.02),at(length,.02),y,y+.48,'#dcfffb')
    })
    mesh.cap(ring,roof,'#5affde')
  }
  return mesh.build()
}

export function attachLifts(tower,shafts) {
  // Keep foreground objects in the depth buffer. Dim the background, draw the
  // shafts and then keep just the outermost facade for the translucent pass.
  function layer(order,geometry,options) {
    const mesh = new Mesh(geometry,new MeshBasicMaterial({transparent:true,...options}))
    mesh.renderOrder = order
    tower.add(mesh)
    return mesh
  }
  const shade = layer(1,tower.geometry,{color:'#072847',opacity:.68,depthWrite:false})
  const lifts = layer(2,liftGeometry(shafts),{vertexColors:true})
  const depth = layer(3,tower.geometry,{colorWrite:false})
  tower.renderOrder = 4
  Object.assign(tower.material,{transparent:true,opacity:.37,needsUpdate:true})
  return ()=>{
    tower.remove(shade,lifts,depth)
    tower.renderOrder = 0
    Object.assign(tower.material,{transparent:false,opacity:1,needsUpdate:true})
    lifts.geometry.dispose()
    for (const mesh of [shade,lifts,depth]) mesh.material.dispose()
  }
}

// Match the published line to the closest large opening facing the same
// direction on this storey. A penthouse can have several such openings.
export function homeWindow(row) {
  const {origin,direction} = facade(row)
  const {ring,windows} = envelopes[row.buildingId].find(step=>step.top>=row.floor)
  let best
  for (const [index,offset,width] of windows) {
    if (width<2.4) continue
    const {normal,at} = edge(ring,index)
    if (normal[0]!==direction[0] || normal[1]!==direction[1]) continue
    const [x,y] = at(offset+width/2)
    const distance = Math.hypot(x-origin[0],y-origin[1])
    if (!best || best.distance>distance) {
      const [u,v] = toWorld(at(offset+width/2,.22))
      best = {position:new Vector3(u,floorBase(row.floor,row.buildingId)+1.5,v), width:width*metres, normal, distance}
    }
  }
  return best
}

// Eight vertical tiles: plain, living room, bedroom, service window,
// lobby, metal fins, solar panels and shopfront. Dimensions and colours
// of the reveals are illustrative; frame locations come from A-WIN.
export function facadeTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  function rect(color,x,y,w,h) {
    ctx.fillStyle = color
    ctx.fillRect(x,y,w,h)
  }
  rect('#ffffff',0,0,2048,256)
  for (const id of Object.keys(envelopes)) {
    const [x,y] = numberCell(id)
    rect('#463c30',x,y,22,50)
    ctx.fillStyle = '#ffedcd'
    ctx.textAlign = 'center'
    ctx.font = 'bold 15px Arial'
    for (let i=0;i<3;i++) ctx.fillText(id[i],x+11,y+14+i*15)
  }
  function windows(tile,count,top,bottom,base) {
    ctx.setTransform(1,0,0,1,tile*256,0)
    rect(base,0,0,256,256)
    rect('#38464f',5,top-4,246,bottom-top+8)
    const glass = ctx.createLinearGradient(0,top,0,bottom)
    glass.addColorStop(0,'#24384a')
    glass.addColorStop(.14,'#456178')
    glass.addColorStop(.72,'#889eab')
    glass.addColorStop(1,'#526877')
    const span = 238/count
    for (let i=0;i<count;i++) {
      const x = 9+i*span
      rect(glass,x+2,top,span-4,bottom-top)
      rect(i%3===0?'#e4eef448':'#b8ced220',x+2,top,span*.23,bottom-top)
      rect('#d3d9d9',x,top,1.4,bottom-top)
    }
    if (tile!==3) {
      const sill = top+(bottom-top)*.65
      rect('#314659',6,sill,244,5)
      rect('#e2e4db',6,sill,244,1.5)
      rect('#43516663',9,sill+5,238,bottom-sill-5)
    }
    rect('#1c354c',5,bottom+3,246,2)
    rect('#edf1f0',4,bottom+5,248,3)
  }
  windows(1,4,22,210,'#e2e3e1')
  windows(2,2,22,204,'#d4d6d5')
  windows(3,2,36,145,'#edece6')
  windows(4,4,35,249,'#61656a')
  windows(7,6,22,234,'#ece8df')
  ctx.setTransform(1,0,0,1,5*256,0)
  rect('#455562',0,0,256,256)
  for (let i=0;i<256;i+=16) rect('#89959b',i,0,6,256)
  ctx.setTransform(1,0,0,1,6*256,0)
  rect('#384f63',0,0,256,256)
  for (let i=0;i<256;i+=32) rect('#98a9b6',i,0,2,256)
  for (let i=0;i<256;i+=64) rect('#abb6bb',0,i,256,3)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  return texture
}

const numberCell = id=>[(Number(id)-201)%5*22,Math.floor((Number(id)-201)/5)*50]

// Reuse the window strips in the atlas. A sky gradient in the reflected
// direction gives the glass depth without a second pass over the site.
export function facadeMaterial(map,highQuality) {
  const material = new MeshLambertMaterial({map,vertexColors:true})
  if (!highQuality) return material
  material.onBeforeCompile = shader=>{
    shader.vertexShader = 'varying vec2 facade;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      // panel() emits four consecutive vertices starting at bottom left.
      bool right = fract(uv.x*8.)>.5;
      float corner = uv.y>0. ? (right ? 2. : 3.) : (right ? 1. : 0.);
      facade = vec2(float(gl_VertexID)-corner,position.y);
    `)
    shader.fragmentShader = 'varying vec2 facade;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float tile = floor(vMapUv.x*8.), height = fract(vMapUv.y);
      vec2 span = tile<2.5 ? vec2(.2,.91) : tile<3.5 ? vec2(.44,.85) : vec2(.1,.85);
      float glass = step(.5,tile)*(1.-step(4.5,tile)*step(tile,6.5))*step(span.x,height)*step(height,span.y);
      float detail = 1.-smoothstep(.22,.75,fwidth(vMapUv.y));
      if (glass>0.) {
        vec3 view = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
        vec3 reflected = transformDirectionByInverseViewMatrix(reflect(-view,normal),viewMatrix);
        float sky = smoothstep(-.25,.42,reflected.y+.006*facade.y);
        float bay = fract(floor(facade.x+.5)*.618034+floor(vMapUv.y)*.414214);
        float edge = pow(max(0.,1.-abs(dot(view,normal))),3.);
        vec3 tint = mix(vec3(.71,.80,.85),vec3(1.16,1.34,1.50),sky);
        diffuseColor.rgb *= mix(vec3(1.),tint*(.82+.44*bay)+.34*edge,detail);
      }
    `)
  }
  return material
}

// A door annotation is outside its building. Project it onto a broad
// outward facing wall, allowing for the recessed sides of L-shaped cores.
export function doorways(id) {
  const ring = envelopes[id][0].ring.map(toWorld)
  return cad.G.door.filter(([n])=>String(n)===id).map(([,x,z])=>{
    const [u,v] = toWorld([x,z])
    let best
    ring.forEach(([a,b],i)=>{
      const {normal,length,at} = edge(ring,i)
      if (length<4.75 || normal[0]*(u-a)+normal[1]*(v-b)<0) return
      const width = Math.min(length,5.62)
      const s = Math.max(width/2,Math.min(length-width/2,(u-a)*normal[1]-(v-b)*normal[0]))
      const [r,t] = at(s)
      const distance = Math.hypot(r-u,t-v)
      if (!best || best.distance>distance) best = {distance,index:i,s,at:(x,y)=>at(s+x*width/5.62,y)}
    })
    return best
  })
}

// Project each labelled pilotis onto the nearest pair of opposite faces.
// Three L-shaped ends have only one nearby face and open to a recess.
export function passages(id) {
  const ring = envelopes[id][0].ring.map(toWorld)
  return cad.G.pilotis.filter(([n])=>String(n)===id).map(([,x,z])=>{
    const center = toWorld([x,z])
    const sides = ring.flatMap(([u,v],index)=>{
      const {normal:[nx,nz],length} = edge(ring,index)
      const s = (center[0]-u)*nz-(center[1]-v)*nx
      const d = (u-center[0])*nx+(v-center[1])*nz
      if (s<0 || s>length || d<=0 || d>8.5) return []
      return [{index,s,d,margin:Math.min(s,length-s),axis:nx?0:1,side:nx||nz}]
    })
    const first = sides.sort((a,b)=>b.margin-a.margin)[0]
    const back = sides.find(s=>s.axis===first.axis && s.side===-first.side)
    const ends = back ? [first,back] : [first]
    const half = Math.min(2.2,...ends.map(p=>p.margin-.09))
    const depth = first.d+(back?.d ?? 1.25)
    const {at} = edge(ring,first.index)
    return {center,ends,half,depth,at:(u,v)=>at(first.s+u,-v)}
  })
}

// A white patch in the otherwise unused right half of tile zero. The
// night shader uses it to identify light strips in the same facade batch.
const stripUV = Array(4).fill([.09,.5])

function passage(mesh,{ends,half,depth,at}) {
  const h = 3.65, a = at(-half,0), b = at(half,0), c = at(half,depth), d = at(-half,depth)
  mesh.panel(a,d,0,h,'#99918a')
  mesh.panel(c,b,0,h,'#928c84')
  if (ends.length===1) mesh.panel(d,c,0,h,'#726e68',7)
  mesh.cap([a,b,c,d],.036,'#c7c1b9')
  mesh.quad([d,c,b,a],[h,h,h,h],'#857968')
  // Inward face of the core and recessed strip lighting.
  mesh.panel(at(half-.024,depth*.71),at(half-.024,depth*.34),.1,2.8,'#ccc2ae',7)
  for (let v=1.1;v<depth-.45;v+=1.9) {
    const r = Math.min(half-.11,1)
    const ring = [at(-r,v),at(r,v),at(r,v+.14),at(-r,v+.14)]
    mesh.quad(ring.reverse(),Array(4).fill(h-.034),'#fff5ca',stripUV)
  }
}

function lobby(mesh,id,at,open) {
  const lintel = '#e3e1da', dark = '#393a3a'
  function box(l,f,r,b,low,high,tint) {
    const ring = [at(l,f),at(l,b),at(r,b),at(r,f)]
    mesh.block(ring,low,high,tint,tint)
    if (low) mesh.quad(ring.reverse(),[low,low,low,low],'#afa594')
  }
  box(-2.79,.09,2.79,1.47,3.02,3.52,lintel)
  for (const x of [-2.51,2.51]) {
    box(x-.24,0,x+.24,1.47,0,3.05,lintel)
    box(x-.2,1.47,x+.2,1.48,.07,2.99,'#f7f6ef')
  }
  box(-2.3,.16,2.34,2.8,2.81,2.97,dark)
  box(-2.24,2.68,2.32,2.8,2.75,2.8,'#52514e')
  for (let i=0;i<16;i++) {
    const x = -2.18+.28*i
    box(x,1.42,x+.22,2.69,2.755,2.81,'#b79774')
  }
  mesh.panel(at(open ? .12 : -2.35,.19),at(2.35,.19),.04,2.84,'#ffdfad',7)
  for (const x of [.1,1.24,2.07]) box(x-.29,.22,x+.29,1.64,0,2.82,dark)
  for (const x of [.82,1.69]) box(x-.039,.85,x+.039,1.38,.08,2.71,'#aa8f71')
  const strip = [at(-2.26,2.819),at(2.26,2.819)]
  mesh.quad([...strip,strip[1],strip[0]],[2.835,2.835,2.865,2.865],'#ffe6b1',stripUV)
  for (const x of [-1.62,-.6,.62,1.64]) {
    const lamp = [at(x-.085,2.05),at(x+.085,2.05),at(x+.085,2.22),at(x-.085,2.22)]
    mesh.quad(lamp,Array(4).fill(2.745),'#fff4ce',stripUV)
  }
  box(-2.46,1.49,-2.32,1.525,.83,1.33,dark)
  box(-2.43,1.53,-2.35,1.54,1.15,1.27,'#93bccc')
  const [x,y] = numberCell(id)
  const l = (x+1)/2048, r = (x+21)/2048, v = 1-(y+1)/256, b = 1-(y+49)/256
  const p = at(-.133,1.66), q = at(.333,1.66)
  mesh.quad([p,q,q,p],[.89,.89,1.92,1.92],'#ffffff',[[l,b],[r,b],[r,v],[l,v]])
  box(-2.81,.05,2.8,3.43,.005,.074,'#c2bfb5')
  box(-2.6,3.43,.02,6.13,.008,.028,'#dfdbd0')
}

function elevation(mesh, data, ring, first, roof, id,openings) {
  const low = floorBase(first,id)
  const high = Math.min(roof,floorBase(data.top+1,id))
  const {panel} = mesh
  ring.forEach((a,i)=>{
    const {length,front,at} = edge(ring,i)
    const frames = data.windows.filter(w=>w[0]===i)
    const blank = !frames.length && length>6
    const wall = blank ? '#c5c4bd' : front ? '#f6f4ee' : '#dddcd6'
    const start = first===1 ? floorBase(2,id) : low
    const cuts = openings.get(i) ?? []
    if (first===1) {
      let p = 0
      for (const [from,to] of cuts) {
        if (from>p) panel(at(p),at(from),0,3.65,'#686966')
        p = Math.max(p,to)
      }
      if (length>p) panel(at(p),at(length),0,3.65,'#686966')
      panel(a,at(length),3.65,start,'#918a82')
      panel(at(0,.05),at(length,.05),start-.16,start,'#d0caba')
    }
    panel(a,at(length),start,high,wall)
    if (roof>high) panel(a,at(length),high,roof,'#f5f3eb')
    if (blank) {
      const from = length*.18, to = length*.42
      panel(at(from,.06),at(to,.06),start,high,'#eff2f3',5)
      panel(at(to+.08,.06),at(to+.24,.06),start,high,'#a5977a')
    }
    if (front && frames.length && length>10) {
      panel(at(.2,.04),at(length-.2,.04),start,high,'#a7b1b7')
      for (let k=0;k<frames.length;k++) {
        const [,offset,width] = frames[k]
        const from = Math.max(0,(offset-.38)*metres)
        const to = Math.min(length,(offset+width+.38)*metres)
        panel(at(from,.06),at(to,.06),start,high,k%3===0 ? '#fffdf8' : '#e4e4e0')
      }
      panel(at(0,.12),at(length,.12),high-.38,high,'#fffef7')
    }
    for (const [,offset,width,ground] of frames) {
      const left = offset*metres, right = left+width*metres
      const tile = front ? width>2.9 ? 1 : 2 : 3
      const shade = ['#f2f6fa','#c1d1df','#ffffff','#c7c6bd'][Math.floor(offset*10)%4]
      const begin = id==='207' && first===1 && at(left)[1]<toWorld([0,506])[1] ? 3 : Math.max(first,2)
      const bottom = floorBase(begin,id)
      if (first===1 && !cuts.some(([a,b])=>a<right && b>left)) {
        if (ground) panel(at(left,.07),at(right,.07),.79,3.65,shade,tile)
        else panel(at(left,.07),at(right,.07),.1,3.65,'#a0a8a9',4)
      }
      // Split raised penthouse bays from the repeated standard-height strip.
      const split = Math.max(begin,envelopes[id].at(-1).top-1)
      if (split<=data.top && floorBase(split+1,id)-floorBase(split,id)>3) {
        const y = floorBase(split,id)
        if (split>begin) panel(at(left,.08),at(right,.08),bottom,y,shade,tile,split-begin)
        panel(at(left,.08),at(right,.08),y,high,shade,tile,data.top-split+1)
      } else panel(at(left,.08),at(right,.08),bottom,high,shade,tile,data.top-begin+1)
      // Raised white mullion at the outside of each living-room bay.
      if (tile===1) {
        panel(at(left,.08),at(left,.31),bottom,roof,'#b5bbc1')
        panel(at(left,.31),at(left+.15,.31),bottom,roof,'#f5f4ef')
        panel(at(left+.15,.31),at(left+.15,.08),bottom,roof,'#d2d6d7')
      }
    }
  })
  mesh.cap(ring,roof,'#b5bec1')
}

function rooftop(mesh, ring, lifts, roof, above) {
  const occupied = []
  for (const [x,y,r,b] of lifts) {
    const [u,v] = toWorld([x,y]), [s,t] = toWorld([r,b])
    occupied.push([u-.7,v-.7,s+.7,t+.7])
    const box = rectangle(u-.45,v-.45,s+.45,t+.45)
    mesh.block(box,roof,roof+3,'#adaba4','#dce0de')
    mesh.block(box,roof+3,roof+5.94,'#868785','#dce0de')
    mesh.block(rectangle(u-.55,v-.55,s+.55,t+.55),roof+5.94,roof+6.1,'#efeee7','#dadbd4')
    for (let i=0;i<4;i++) {
      const {at,length} = edge(box,i)
      mesh.panel(at(.47,.02),at(length-.47,.02),roof+3.96,roof+5.14,'#aea697',5)
    }
  }
  // A low coping runs along every part of the edge that is open to the sky,
  // and inset solar rows along the front.
  ring.forEach((_,i)=>{
    const {length,front,at} = edge(ring,i)
    if (length<2) return
    for (const span of above ? outside(above,at(0,-.12),at(length,-.12)) : [[0,1]]) {
      const [s,e] = span.map(t=>t*length)
      if (e-s>.5) mesh.block([at(s),at(e),at(e,-.24),at(s,-.24)],roof,roof+.22,'#cacdc8','#faf9ef')
    }
    if (!front || length<9 || (above && contains(above,at(length/2,-.15)))) return
    for (let k=1;k+5<length;k+=5.45) {
      const line = [at(k,-1.2),at(k+5,-1.2),at(k+5,-4),at(k,-4)]
      if (line.some(p=>!contains(ring,p) || (above && contains(above,p)))) continue
      const x = Math.min(line[0][0],line[2][0]), z = Math.min(line[0][1],line[2][1])
      const r = Math.max(line[0][0],line[2][0]), b = Math.max(line[0][1],line[2][1])
      if (occupied.some(([l,t,right,end])=>l<r && right>x && t<b && end>z)) continue
      if ([ring,above].some(loop=>loop?.some(([u,v])=>u>x && u<r && v>z && v<b))) continue
      occupied.push([x,z,r,b])
      for (const offset of [.3,2.5,4.7]) {
        const p = at(k+offset,-1.2), q = at(k+offset,-4)
        mesh.quad([p,q,q,p],[roof,roof,roof+.82,roof+.21],'#60707b')
        mesh.quad([q,p,p,q],[roof,roof,roof+.21,roof+.82],'#60707b')
      }
      mesh.quad(line,[roof+.21,roof+.21,roof+.82,roof+.82],'#ffffff',
        [[.752,0],[.873,0],[.873,1],[.752,1]])
    }
  })
}

export function towerGeometry(id,lights) {
  const mesh = surfaces()
  const steps = envelopes[id]
  const openings = new Map()
  for (const item of passages(id)) {
    passage(mesh,item)
    for (const {index,s} of item.ends) {
      if (!openings.has(index)) openings.set(index,[])
      openings.get(index).push([s-item.half,s+item.half])
    }
  }
  for (const cuts of openings.values()) cuts.sort(([a],[b])=>a-b)
  let first = 1
  for (const [i,step] of steps.entries()) {
    const ring = step.ring.map(toWorld)
    const roof = step===steps.at(-1) ? heights[id] : floorBase(step.top+1,id)
    elevation(mesh,step,ring,first,roof,id,first===1?openings:new Map())
    rooftop(mesh,ring,step.lifts,roof,steps[i+1]?.ring.map(toWorld))
    first = step.top+1
  }
  const lobbyStart = mesh.vertexCount
  for (const entry of doorways(id)) {
    const open = openings.get(entry.index)?.some(([l,r])=>entry.s>=l && entry.s<=r)
    if (entry.distance<11) {
      lobby(mesh,id,entry.at,open)
      if (lights) {
        const [x,z] = entry.at(-.66,2.05)
        lights.pool(toPlan({x,z}),1.78,5.6,3.2,1.45)
      }
    }
  }
  const geometry = mesh.build()
  const center = geometry.boundingBox.getCenter(new Vector3())
  // A label belongs over a roof, not in the empty inside corner of an L.
  const top = steps.at(-1)
  const [x,y,r,b] = top.lifts[0]
  const [u,v] = toWorld([(x+r)/2,(y+b)/2])
  return {geometry,center,lobbyStart,anchor:new Vector3(u,heights[id]+6.7,v)}
}
