import { CanvasTexture, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three'
import { heights } from '../amenities.js'
import envelopes from '../cad/envelopes.json' with { type:'json' }
import cad from '../cad/amenities.json' with { type:'json' }
import { facade, metres } from '../siteMetrics.js'
import { edge, rectangle, surfaces, toWorld } from './geometry.js'

export const floorBase = floor => floor===1 ? 0 : 3.55+(floor-2)*2.8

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
      best = {position:new Vector3(u,floorBase(row.floor)+1.5,v), width:width*metres, normal, distance}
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
      if (!best || best.distance>distance) best = {distance,at:(x,y)=>at(s+x*width/5.62,y)}
    })
    return best
  })
}

function lobby(mesh,id,at) {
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
  mesh.panel(at(-2.35,.19),at(2.35,.19),.04,2.84,'#ffdfad',7)
  for (const x of [.1,1.24,2.07]) box(x-.29,.22,x+.29,1.64,0,2.82,dark)
  const [x,y] = numberCell(id)
  const l = (x+1)/2048, r = (x+21)/2048, v = 1-(y+1)/256, b = 1-(y+49)/256
  const p = at(-.133,1.66), q = at(.333,1.66)
  mesh.quad([p,q,q,p],[.89,.89,1.92,1.92],'#ffffff',[[l,b],[r,b],[r,v],[l,v]])
  box(-2.81,.05,2.8,3.43,.005,.074,'#c2bfb5')
  box(-2.6,3.43,.02,6.13,.008,.028,'#dfdbd0')
}

function elevation(mesh, data, ring, first, roof, id) {
  const low = floorBase(first)
  const high = Math.min(roof,floorBase(data.top+1))
  const {panel} = mesh
  ring.forEach((a,i)=>{
    const {length,front,at} = edge(ring,i)
    const frames = data.windows.filter(w=>w[0]===i)
    const blank = !frames.length && length>6
    const wall = blank ? '#c5c4bd' : front ? '#f6f4ee' : '#dddcd6'
    const start = first===1 ? 3.55 : low
    if (first===1) {
      panel(a,at(length),0,start,'#686966')
      panel(at(0,.05),at(length,.05),start-.47,start,'#d0caba')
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
      const bottom = floorBase(begin)
      if (first===1 && ground) panel(at(left,.07),at(right,.07),.16,3.08,shade,tile)
      if (first===1 && !ground) panel(at(left,.07),at(right,.07),.1,bottom-.48,'#a0a8a9',4)
      panel(at(left,.08),at(right,.08),bottom,high,shade,tile,data.top-begin+1)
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

function rooftop(mesh, ring, lifts, roof) {
  for (const [x,y,r,b] of lifts) {
    const [u,v] = toWorld([x,y]), [s,t] = toWorld([r,b])
    const box = rectangle(u-.45,v-.45,s+.45,t+.45)
    mesh.block(box,roof,roof+3.15,'#9fa4a4','#dce0de')
    mesh.block(rectangle(u-.55,v-.55,s+.55,t+.55),roof+3.15,roof+3.4,'#efeee7','#dadbd4')
  }
  // A low coping and inset solar rows run along the open roof edge.
  ring.forEach((a,i)=>{
    const {length,front,at} = edge(ring,i)
    if (length<2) return
    mesh.block([a,at(length),at(length,-.24),at(0,-.24)],roof,roof+.22,'#cacdc8','#faf9ef')
    if (!front || length<9) return
    for (let k=1;k+5<length;k+=5.45) {
      const line = [at(k,-1.2),at(k+5,-1.2),at(k+5,-4),at(k,-4)]
      mesh.panel(line[0],line[1],roof,roof+.32,'#60707b')
      mesh.panel(line[1],line[2],roof,roof+.32,'#60707b')
      mesh.panel(line[2],line[3],roof,roof+.32,'#60707b')
      mesh.panel(line[3],line[0],roof,roof+.32,'#60707b')
      mesh.sheet(line,roof+.32,6)
    }
  })
}

export function towerGeometry(id) {
  const mesh = surfaces()
  const steps = envelopes[id]
  let first = 1
  for (const step of steps) {
    const ring = step.ring.map(toWorld)
    const roof = step===steps.at(-1) ? heights[id] : floorBase(step.top+1)
    elevation(mesh,step,ring,first,roof,id)
    rooftop(mesh,ring,step.lifts,roof)
    first = step.top+1
  }
  for (const entry of doorways(id)) if (entry && entry.distance<11) lobby(mesh,id,entry.at)
  const geometry = mesh.build()
  const center = geometry.boundingBox.getCenter(new Vector3())
  // A label belongs over a roof, not in the empty inside corner of an L.
  const top = steps.at(-1)
  const [x,y,r,b] = top.lifts[0]
  const [u,v] = toWorld([(x+r)/2,(y+b)/2])
  return {geometry,center,anchor:new Vector3(u,heights[id]+4,v)}
}
