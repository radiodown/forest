import {
  CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry,
  ShapeGeometry, SRGBColorSpace,
} from 'three'
import { boundary, estate, trails, trees, walks } from '../landscape.js'
import { metres, nearest } from '../siteMetrics.js'
import cad from '../cad/amenities.json' with { type:'json' }
import envelopes from '../cad/envelopes.json' with { type:'json' }
import { toPlan } from './geometry.js'
import { details, stone, trim } from './details.js'
import { entrances } from './entrances.js'
import { frontages } from './frontages.js'
import { exercise, playAreas, reserves, siteFixtures } from './fixtures.js'
import { noise } from './materials.js'
import { daycarePlots, gardenArea, parks, playPads, shelters } from './parks.js'
import { corner, courts, gardenShape, level, lightwell, plaza, podium } from './places.js'
import { plazas } from './plazas.js'
import { scaleModels } from './scaleModels.js'

const lawn = '#92b175'
const path = '#e6dfd1'
const left = 15, top = 179, width = 1024, depth = 512

function gardenMap() {
  const canvas = document.createElement('canvas')
  const scale = 4
  canvas.width = width*scale
  canvas.height = depth*scale
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  ctx.setTransform(scale,0,0,scale,-left*scale,-top*scale)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  function paint(d,fill,stroke,size) {
    if (typeof d==='string') d = new Path2D(d)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(d)
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = size
      ctx.stroke(d)
    }
  }
  ctx.clip(new Path2D(boundary))
  paint(boundary,lawn,'#e0e1d4',6)
  paint('M176 419L278 354L354 372L346 445L238 457Z M321 350L344 340L522 355L492 453H372Z M683 463L779 465L772 521H680Z','#95b780')
  paint(walks.join(' '),null,'#8eac7a',10)
  paint(walks.join(' '),null,path,8.2)
  paint(trails.join(' '),null,path,3)
  paint(estate,'#9bbe63','#d3d3c7',5.5)
  paint('M451 370L446 399L440 420L431 453 M484 408L468 407L444 400 M424 469L445 485L463 479',null,path,8)
  paint('M370 409Q358 379 387 377L414 387 M381 425Q393 439 427 442 M496 409Q519 462 453 453',null,'#618c53',7)
  const art = new Path2D()
  art.ellipse(250,421,30,21,0,0,Math.PI*2)
  paint(art,'#96bb68',path,4)
  for (const [x,y] of exercise) {
    const court = new Path2D()
    court.ellipse(x,y,10,7,0,0,2*Math.PI)
    paint(court,'#c7ad82',path,1.8)
  }
  for (const [x,y,k] of playAreas) {
    for (const [u,v,r,fill] of playPads) {
      const circle = new Path2D()
      circle.arc(x+u*k,y+v*k,r*k,0,Math.PI*2)
      paint(circle,fill,path,.9)
    }
  }
  // Preserve an unobstructed view into the cutouts. This reserve also
  // prevents crowns growing through the glazing, kerbs and street furniture.
  for (const ring of [plaza,lightwell,...Object.values(courts)])
    paint('M'+ring.join(' ')+'Z','#cbcaba','#d8d4c9',5.8)
  for (const ring of reserves)
    paint('M'+ring.join(' ')+'Z','#acae9e','#d8d4c9',1.32)
  for (const plot of daycarePlots) paint('M'+plot.join(' ')+'Z','#748277','#dad9c8',4)
  for (const [,x,y] of cad.G.door) {
    const approach = new Path2D()
    approach.arc(x,y,3.8,0,Math.PI*2)
    paint(approach,path)
  }
  for (const [step] of Object.values(envelopes)) {
    const d = new Path2D('M'+step.ring.join(' ')+'Z')
    paint(d,'#82867b','#dad9c8',3)
    paint(d,'#738375','#34493729',5)
  }
  const raster = ctx.getImageData(0,0,canvas.width,canvas.height)
  const pixels = raster.data
  function inGrass(cx,cy) {
    const i = ((cy-top)*scale*canvas.width+(cx-left)*scale)*4
    return pixels[i+1]>pixels[i]+9 && pixels[i+1]>pixels[i+2]+30 && pixels[i+3]>245
  }
  const random = noise(309)
  function plantable(x,y) {
    return inGrass(x,y) && !(
      (x>=375 && x<=486 && y>=385 && y<=441) ||
      (x>=700 && x<=753 && y>=451 && y<=495) ||
      (x>=392 && x<=507 && y>=590) ||
      (x>=454 && x<=483 && y>=542) || (x>=478 && x<=509 && y>=580) ||
      (x>=460 && x<=493 && y>=365 && y<=416) ||
      (x>=565 && x<=617 && y>=445 && y<=467) ||
      (x>=804 && x<=846 && y>=521 && y<=543) ||
      (x>=568 && x<=595 && y>=311 && y<=333) ||
      (x>=388 && x<=414 && y>=325 && y<=352) ||
      (x>=538 && x<=558 && y>=336 && y<=354) ||
      (x>=586 && x<=595 && y>=575) || (x>=486 && x<=496 && y>=365 && y<=379) ||
      (x>=243 && x<=261 && y>=565 && y<=580) || (x>=450 && x<=465 && y>=316 && y<=335) ||
      (x>=817 && x<=878 && y>=408 && y<=435) ||
      shelters.some(([u,v])=>(x-u)**2+(y-v)**2<54) ||
      ((x-250)**2/32**2+(y-421)**2/23**2<1))
  }
  // Keep crowns off the facades, so that they neither grow through a wall
  // nor fill the windows of the lower floors.
  const walls = Object.values(envelopes).map(([{ring}])=>ring)
  const beside = ({cx,cy,r}) => walls.some(ring=>nearest([cx,cy],ring).d*metres<r*.75+2)
  let planting = trees.filter(({cx,cy})=>plantable(cx,cy))
  for (const {cx,cy,r,species} of trees) {
    const x = cx+Math.round(Math.cos(cy)*6), y = cy+Math.round(Math.sin(cx)*6)
    if (plantable(x,y)) planting.push({cx:x,cy:y,r:r*.86,species:(species+1)%4})
  }
  for (let i=0;i<2150;i++) {
    const cx = Math.round(143+random()*785), cy = Math.round(268+random()*330)
    if (plantable(cx,cy)) planting.push({cx,cy,r:2.25+random()*2.1,species:i%13===1?4:i%4})
  }
  planting = planting.filter(tree=>!beside(tree))
  // Subtle variation on paths and turf at eye level. Only touch the
  // painted area, once, before baking the shadows under the planting.
  for (let i=0;i<pixels.length;i+=4) {
    if (!pixels[i+3]) continue
    const shift = (random()-.5)*(pixels[i+1]>pixels[i]?32:12)
    pixels[i]+=shift
    pixels[i+1]+=shift
    pixels[i+2]+=shift
  }
  ctx.putImageData(raster,0,0)
  for (const {cx,cy,r} of planting) {
    const shade = ctx.createRadialGradient(cx,cy,0,cx,cy,r*1.6)
    shade.addColorStop(0,'#1e422e80')
    shade.addColorStop(1,'#1e422e00')
    ctx.fillStyle = shade
    ctx.fillRect(cx-r*1.6,cy-r*1.6,r*3.2,r*3.2)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return {texture,planting}
}

function foundation(m) {
  // Close the vertical street face only up to the local pavement. A
  // continuous extruded top would seal the plazas and the tunnel mouths.
  const segments = new Set()
  const names = {west:'보행 진입광장',south:'주출입구 1',east:'주출입구 2',north:'주출입구 3',
    cafe:'카페테리아',library:'도서관·돌봄센터',stair5:'외부 계단 5',stair6:'외부 계단 6'}
  for (const [key,points] of Object.entries(courts)) {
    const y = level[key]
    for (const p of points.slice(0,-1)) segments.add(p)
    const edge = key==='east' ? points.slice(-2) : [points.at(-1)]
    const extra = key==='library' ? [...corner].reverse().concat([[285,606]]) : []
    const street = [...edge,...extra,points[0]]
    for (let i=1;i<street.length;i++)
      m.wall(street[i-1],street[i],-6.64,y,stone)
    m.facility(names[key],()=>m.floor(points.concat(extra),y,trim,'paver',6.1))
  }
  podium.forEach((a,i)=>{
    if (segments.has(a)) return
    const b = podium[(i+1)%podium.length]
    m.wall(a,b,-6.64,0,'#b7b5a9','tile')
    m.beam(a,b,-.42,.12,.49,trim)
  })
}

export function grounds() {
  const root = new Group()
  const {texture,planting} = gardenMap()
  const model = details()
  foundation(model)
  plazas(model)
  entrances(model)
  frontages(model)
  siteFixtures(model)
  parks(model)
  scaleModels(model)
  for (const [i,{cx,cy,r,species}] of planting.entries()) {
    model.tree([cx,cy],r,species,0,true)
    if (i%2===0) for (let k=0;k<4;k++)
      model.shrub([cx+Math.cos(k*1.54)*1.25,cy+Math.sin(k*1.54)*1.25],0,.7+k*.16,
        ['#64904f','#9bac4a','#558051','#396d4b'][k])
  }
  const geometry = new ShapeGeometry(gardenShape())
  const {position,uv} = geometry.attributes
  for (let i=0;i<position.count;i++)
    uv.setXY(i,.5+position.getX(i)/(width*metres),.5+position.getY(i)/(depth*metres))
  const garden = new Mesh(geometry,new MeshLambertMaterial({map:texture}))
  garden.rotation.x = -Math.PI/2
  garden.receiveShadow = true
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = depth
  const ctx = canvas.getContext('2d')
  ctx.translate(-left,-top)
  ctx.filter = 'blur(11px)'
  ctx.fillStyle = '#183249'
  ctx.fill(new Path2D(boundary))
  const shade = new CanvasTexture(canvas)
  shade.colorSpace = SRGBColorSpace
  const shadow = new Mesh(new PlaneGeometry(width*metres,depth*metres),
    new MeshBasicMaterial({map:shade,transparent:true,opacity:.34,depthWrite:false}))
  shadow.rotation.x = -Math.PI/2
  shadow.position.set(-2,-6.7,-2)
  const {facilities} = model
  garden.userData.areaAt = point=>facilities.get(gardenArea(...toPlan(point)))
  root.add(garden,shadow,model.build())
  return root
}
