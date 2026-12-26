import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { parkingSymbols } from '../parkingSymbols.js'

export const parkingColors = {
  accessible:'#7758b0', charging:'#229467', electric:'#3473ba', family:'#ba8ab8', storage:'#edacb8',
}

// Small, seamless materials for the close views. The same tile is shared
// by every piece using that finish, including the curved retaining walls.
export function noise(seed=1) {
  return ()=>{
    seed = (Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
}

// The texture of a large canvas that belongs to a single view. WebGL keeps a
// copy of its own, so give back the canvas once that copy has been made.
export function ownTexture(canvas) {
  const texture = new CanvasTexture(canvas)
  texture.onUpdate = ()=>{
    canvas.width = canvas.height = 0
    texture.onUpdate = null
  }
  return texture
}

const tiles = new Map()

// Draw each tile once. The street and both basement levels share it, and
// so does the next visit: a disposed texture uploads again when reused.
export function textureFor(name) {
  if (!tiles.has(name)) tiles.set(name,drawTile(name))
  return tiles.get(name)
}

function drawTile(name) {
  const canvas = document.createElement('canvas')
  const size = 512
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const rand = noise(29)
  function rect(color,x=0,y=0,w=size,h=size) {
    ctx.fillStyle = color
    ctx.fillRect(x,y,w,h)
  }
  function gradient(stops) {
    const fill = ctx.createLinearGradient(0,0,0,size)
    stops.forEach(([at,color])=>fill.addColorStop(at,color))
    return fill
  }
  if (name.startsWith('bay-')) {
    const kind = name.slice(4)
    rect('#f9faf6')
    rect(parkingColors[kind] ?? '#879599',10,6,492,500)
    if (parkingSymbols[kind]) {
      ctx.translate(256,256)
      ctx.scale(kind==='accessible'?1:1.33,.66)
      ctx.fillStyle = 'white'
      ctx.fill(new Path2D('M0 0'+parkingSymbols[kind]))
    }
  } else if (name==='shade') {
    const shadow = ctx.createRadialGradient(256,256,0,256,256,256)
    shadow.addColorStop(0,'#151e23a0')
    shadow.addColorStop(.45,'#18241d4a')
    shadow.addColorStop(1,'#18241d00')
    rect(shadow)
  } else if (name==='leaves') {
    rect('#d6d6cc')
    // A mixture of large shaded clusters and small leaf highlights.
    for (let i=0;i<16000;i++) {
      const x = rand()*size, y = rand()*size, r = (i<760?46:11)*rand()
      ctx.fillStyle = rand()<.46 ? '#293e231c' : '#fffcca54'
      ctx.beginPath()
      ctx.ellipse(x,y,r,r*.62,rand()*Math.PI,0,Math.PI*2)
      ctx.fill()
    }
  } else if (name==='glass') {
    rect(gradient([[0,'#182630'],[.27,'#526575'],[.3,'#263d48'],[.72,'#988569'],[1,'#273130']]))
    for (let i=0;i<4;i++) {
      const x = i*128
      if (i!==2) {
        rect(i===0?'#ffc87596':'#ffcc885e',x+12,116,101,286)
        rect('#332e285c',x+72,115,6,315)
        rect('#ffeeaf',x+30,133,47,4)
        rect('#ffdb8a68',x+21,125,64,15)
      }
      for (let j=0;j<6;j++) {
        const y = 340+rand()*100
        rect('#201d1c62',x+10+rand()*90,y,17,480-y)
      }
      rect('#b2d8e236',x+7,0,12+rand()*34,size)
      rect('#16232b',x,0,7,size)
      rect('#94a3a0',x+7,0,1.7,size)
    }
    for (const y of [0,99,500]) rect('#1c272e',0,y,size,12)
    rect('#d2bc93',0,98,size,2)
  } else if (name==='water') {
    rect('#56aab2')
    for (let i=0;i<5300;i++) {
      const x = rand()*size, y = rand()*size, w = 2+rand()*21
      const tint = rand()<.5 ? '#175f7418' : '#ebffff42'
      for (const u of [x,x-size]) rect(tint,u,y,w,.5+rand()*2)
    }
  } else {
    const paving = name==='paver'
    rect(name==='asphalt'?'#565b61':'#8b8d89')
    if (name!=='asphalt') {
      const n = paving?8:4
      const t = size/n
      for (let i=0;i<n;i++) for (let j=0;j<n;j++) {
        const value = Math.round((paving?200:239)+rand()*12)
        rect('rgb('+value+','+(value-2)+','+(value-8)+')',i*t,j*t,t-1.1,t-1.1)
        rect('#ffffff66',i*t,j*t,t,1)
      }
    }
    const pixels = ctx.getImageData(0,0,size,size)
    for (let i=0;i<pixels.data.length;i+=4) {
      const n = (rand()-.5)*(name==='asphalt'?30:20)
      for (let c=0;c<3;c++) pixels.data[i+c]+=n
    }
    ctx.putImageData(pixels,0,0)
  }
  const tile = new CanvasTexture(canvas)
  tile.colorSpace = SRGBColorSpace
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.anisotropy = 8
  return tile
}

export function lettering() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 2048
  const ctx = canvas.getContext('2d')
  const rows = new Map()
  const map = ownTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  function label(text,ratio,tint) {
    const id = text+tint+ratio.toFixed(1)
    if (!rows.has(id)) {
      const row = rows.size, width = 1000, height = 116
      const x = 512+1024*(row%2)
      const y = Math.floor(row/2)*128+6
      const font = 'bold 94px "Malgun Gothic", Arial, sans-serif'
      ctx.font = font
      const w = Math.min(width,height*ratio)
      ctx.save()
      ctx.translate(x,y+height/2)
      ctx.scale(w/Math.max(ctx.measureText(text).width,ratio*93),1)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = tint
      ctx.fillText(text,0,2)
      ctx.restore()
      const u = w/4096, center = x/2048, v = 1-y/2048, b = v-height/2048
      rows.set(id,[[center-u,b],[center+u,b],[center+u,v],[center-u,v]])
    }
    return rows.get(id)
  }
  return {map,label}
}
