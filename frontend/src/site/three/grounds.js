import {
  Box2, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry,
  ShapeGeometry, SRGBColorSpace, Vector2,
} from 'three'
import { clearings, outdoorNamed, playPads, plays, workouts } from '../facilityData.js'
import { boundary, estate, trails, trees, walks } from '../landscape.js'
import { metres, nearest } from '../siteMetrics.js'
import cad from '../cad/amenities.json' with { type:'json' }
import envelopes from '../cad/envelopes.json' with { type:'json' }
import { between, toPlan } from './geometry.js'
import { daycarePlots } from './daycare.js'
import { details, stone, trim } from './details.js'
import { entrances } from './entrances.js'
import { frontages } from './frontages.js'
import { reserves, siteFixtures } from './fixtures.js'
import { foliage } from './foliage.js'
import { noise, ownTexture } from './materials.js'
import { gardenArea, parks, shelters } from './parks.js'
import { corner, courts, gardenShape, level, lightwell, plaza, podium } from './places.js'
import { plazas } from './plazas.js'
import { scaleModels } from './scaleModels.js'

const padColors = ['#e7bd87','#d98962','#f3ac6f']
const left = 15, top = 179, width = 1024, depth = 512

// Follow the same curves as the paving. Try the other verge and a short
// shift along the path if the planned spot is a junction, tree or building.
function pathLights(lights,plantable,planting) {
  const path = document.createElementNS('http://www.w3.org/2000/svg','path')
  const chosen = []
  function place(s,tall) {
    const p = path.getPointAtLength(s), a = path.getPointAtLength(s-.5), b = path.getPointAtLength(s+.5)
    const dx = b.x-a.x, dz = b.y-a.y, d = Math.hypot(dx,dz)
    if (!d) return false
    for (const side of [1,-1]) {
      const k = side*(tall ? 4.65 : 2.04)/d
      const x = p.x-k*dz, z = p.y+k*dx
      // Leave room for the pond banks and the trees and lamps placed
      // individually just outside the clearings.
      if (!plantable(Math.round(x*4)/4,Math.round(z*4)/4,4.5)) continue
      if (chosen.some(([u,v])=>(x-u)**2+(z-v)**2<(tall ? 155 : 78))) continue
      if (planting.some(({cx,cy,r})=>(x-cx)**2+(z-cy)**2<(tall ? r*.7 : 1.25)**2)) continue
      chosen.push([x,z])
      lights.post([x,z],between([x,z],[p.x,p.y],.56),tall)
      return true
    }
    return false
  }
  for (const [lines,tall] of [[walks,true],[trails,false]]) {
    for (const line of lines) for (const segment of line.split('M').slice(1)) {
      path.setAttribute('d','M'+segment)
      const length = path.getTotalLength(), count = Math.round(length/(tall ? 19 : 13))
      for (let i=0;i<count;i++) {
        const s = (i+.5)*length/count
        for (const delta of [0,2,-2,4,-4]) if (place(s+delta,tall)) break
      }
    }
  }
}

function gardenMap(highQuality,lights) {
  const lawn = '#92b175', path = '#e6dfd1'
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
  const {at:[artX,artY],areas:[[,,artWidth,artHeight]]} = outdoorNamed('아트필드')
  const art = new Path2D()
  art.ellipse(artX,artY,artWidth,artHeight,0,0,Math.PI*2)
  paint(art,'#96bb68',path,4)
  for (const {at:[x,y],areas:[[,,rx,ry]]} of workouts) {
    const court = new Path2D()
    court.ellipse(x,y,rx,ry,0,0,2*Math.PI)
    paint(court,'#c7ad82',path,1.8)
  }
  for (const {at:[x,y],scale:k} of plays) {
    playPads.forEach(([u,v,r],i)=>{
      const circle = new Path2D()
      circle.arc(x+u*k,y+v*k,r*k,0,Math.PI*2)
      paint(circle,padColors[i],path,.9)
    })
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
  function plantable(x,y,margin=0) {
    return inGrass(x,y) && !clearings.some(([l,t,r,b])=>x>=l-margin && x<=r+margin && y>=t-margin && y<=b+margin) &&
      !shelters.some(([u,v])=>(x-u)**2+(y-v)**2<54) &&
      (x-artX)**2/(artWidth+2)**2+(y-artY)**2/(artHeight+2)**2>=1
  }
  // Keep crowns off the facades, so that they neither grow through a wall
  // nor fill the windows of the lower floors. Most trees are nowhere near a
  // building, so look at the bounds of its walls first.
  const walls = Object.values(envelopes).map(([{ring}])=>({ring,
    box:new Box2().setFromPoints(ring.map(([x,y])=>new Vector2(x,y)))}))
  const at = new Vector2()
  function beside({cx,cy,r}) {
    const reach = r*.75+2
    at.set(cx,cy)
    return walls.some(({ring,box})=>box.distanceToPoint(at)*metres<reach && nearest([cx,cy],ring).d*metres<reach)
  }
  let planting = trees.filter(({cx,cy})=>plantable(cx,cy))
  for (const {cx,cy,r,species} of trees) {
    const x = cx+Math.round(Math.cos(cy)*6), y = cy+Math.round(Math.sin(cx)*6)
    if (plantable(x,y)) planting.push({cx:x,cy:y,r:r*.86,species:(species+1)%4})
  }
  for (let i=0;i<2150;i++) {
    // Draw the size even where nothing grows, so that moving one facility
    // does not rearrange the trees of the whole site.
    const cx = Math.round(143+random()*785), cy = Math.round(268+random()*330), r = 2.25+random()*2.1
    if (plantable(cx,cy)) planting.push({cx,cy,r,species:i%13===1?4:i%4})
  }
  planting = planting.filter(tree=>!beside(tree))
  if (lights) pathLights(lights,plantable,planting)
  // Subtle variation on paths and turf at eye level. Only touch the
  // painted area, once, before baking the shadows under the planting.
  const turfNoise = highQuality ? 16 : 32, pathNoise = highQuality ? 8 : 12
  for (let i=0;i<pixels.length;i+=4) {
    if (!pixels[i+3]) continue
    const green = pixels[i+1]>pixels[i]
    const shift = (random()-.5)*(green ? turfNoise : pathNoise)
    // The grass mask also determines tree positions. Grade its colours
    // after planting so a quality change cannot move a tree at a path edge.
    if (highQuality && green) {
      const vivid = pixels[i+1]-pixels[i+2]>70
      pixels[i]-=14
      pixels[i+1]-=vivid ? 21 : 16
      pixels[i+2]+=vivid ? 6 : -6
    }
    pixels[i]+=shift
    pixels[i+1]+=shift
    pixels[i+2]+=shift
  }
  // The canvas had to stay in main memory to be read. From here on, let the
  // graphics card paint: it shades the trees and passes the picture on to
  // WebGL in a fraction of the time. Drawing the first canvas on the second
  // would leave a copy of 33 MB in the browser's image cache on every visit.
  const shaded = document.createElement('canvas')
  shaded.width = canvas.width
  shaded.height = canvas.height
  const over = shaded.getContext('2d')
  over.putImageData(raster,0,0)
  over.setTransform(ctx.getTransform())
  over.clip(new Path2D(boundary))
  for (const {cx,cy,r} of planting) {
    const radius = r*(highQuality ? 1.83 : 1.6)
    const shade = over.createRadialGradient(cx,cy,0,cx,cy,radius)
    shade.addColorStop(0,highQuality ? '#163328af' : '#1e422e80')
    shade.addColorStop(1,'#1e422e00')
    over.fillStyle = shade
    over.fillRect(cx-radius,cy-radius,2*radius,2*radius)
  }
  const texture = ownTexture(shaded)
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

export function grounds(highQuality=false,receive,lights) {
  const root = new Group()
  const {texture,planting} = gardenMap(highQuality,lights)
  const model = details(highQuality,lights)
  foundation(model)
  plazas(model)
  entrances(model)
  frontages(model)
  siteFixtures(model)
  parks(model)
  scaleModels(model)
  const shrubs = highQuality ? ['#5b804f','#8e9a55','#516f48','#3e664d'] : ['#64904f','#9bac4a','#558051','#396d4b']
  for (const {cx,cy,r,species} of planting) {
    model.tree([cx,cy],r,species,0,true)
    if ((cx+cy)%2===0) for (let k=0;k<4;k++)
      model.shrub([cx+Math.cos(k*1.54)*1.25,cy+Math.sin(k*1.54)*1.25],0,.7+k*.16,
        shrubs[k])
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
  const structures = model.build()
  root.add(garden,shadow,structures)
  const seen = new Set()
  function illuminate(material,name) {
    if (lights && !seen.has(material)) {
      seen.add(material)
      lights.receive(material,name)
    }
    return receive ? receive(material) : material
  }
  root.traverse(mesh=>{ if (mesh.isMesh) illuminate(mesh.material,mesh.name) })
  if (highQuality) root.userData.focusLeaves = foliage(structures,illuminate)
  lights?.finish(root)
  return root
}
