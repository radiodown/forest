import {
  CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, Vector3,
} from 'three'
import { buildings, fieldLines, plannedSites, polygon, radius, roadPaths } from '../neighborhoodMap.js'
import { perimeter } from '../landscape.js'
import { nearest } from '../siteMetrics.js'
import { contains, surfaces, toWorld } from './geometry.js'

const site = perimeter.map(toWorld)

// If a roof would project across the site boundary, keep only its footprint.
// Compare the camera's descent per metre towards the site with the slope
// from each roof corner to the nearest point on the boundary.
export function roofClearance(height,ring) {
  const slopes = ring.map(([x,z])=>{
    const {q,d} = nearest([x,z],site)
    return new Vector3((q[0]-x)/d,d/height,(q[1]-z)/d)
  })
  return look=>slopes.every(slope=>slope.dot(look)<=0)
}

// Flat streets and untextured blocks for the site overview. The detailed
// terrain, facades and vegetation belong to the view from inside a home.
export function neighborhood() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = radius*2
  const ctx = canvas.getContext('2d')
  ctx.translate(radius,radius)
  ctx.fillStyle = '#e5e8e9'
  ctx.fillRect(-radius,-radius,2*radius,2*radius)
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const {lot,field} of plannedSites) {
    ctx.fillStyle = '#dce2e4'
    ctx.fill(new Path2D(polygon(lot)))
    if (field) {
      const pitch = new Path2D(polygon(field))
      ctx.fillStyle = '#c8d5d3'
      ctx.fill(pitch)
      pitch.addPath(new Path2D(fieldLines(field)))
      ctx.strokeStyle = '#f1f5f5'
      ctx.lineWidth = 1.2
      ctx.stroke(pitch)
    }
  }
  for (const {d,strokeWidth,stroke} of roadPaths) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = strokeWidth
    ctx.stroke(new Path2D(d))
  }

  const group = new Group()
  group.position.y = -6.8
  group.renderOrder = -1
  const material = new MeshLambertMaterial({vertexColors:true,emissive:'#959ca0'})
  const proposed = new MeshLambertMaterial({vertexColors:true,emissive:'#c7cfd2'})
  const blocks = []
  function addBlock([height,ring],plan) {
    ctx.fill(new Path2D(polygon(ring)))
    const block = surfaces()
    block.block(ring,0,height,plan ? '#646b6e' : '#acb1b4',plan ? '#8e9294' : '#c4c6c8')
    const mesh = new Mesh(block.build(),plan ? proposed : material)
    if (plan) mesh.userData.plan = plan
    group.add(mesh)
    blocks.push({mesh,clear:roofClearance(height,ring)})
  }
  ctx.shadowColor = '#41536a55'
  ctx.shadowBlur = 10
  ctx.fillStyle = '#b8c2c9'
  for (const building of buildings) addBlock(building)
  ctx.shadowColor = '#41536a30'
  ctx.shadowBlur = 6
  ctx.fillStyle = '#cdd5d9'
  const plans = plannedSites.map(({name,lot,buildings})=>{
    const plan = {name:name+' · 건물 형태 예시',lot,parts:[]}
    for (const building of buildings) addBlock(building,plan)
    return plan
  })
  ctx.shadowBlur = 0
  const fade = ctx.createRadialGradient(0,0,340,0,0,radius)
  fade.addColorStop(0,'white')
  fade.addColorStop(1,'transparent')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = fade
  ctx.fillRect(-radius,-radius,2*radius,2*radius)

  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const ground = new Mesh(new PlaneGeometry(2*radius,2*radius),
    new MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  ground.rotation.x = -Math.PI/2
  group.add(ground)
  const night = new Color('#2b394e')
  return {
    group,
    shade(darkness) {
      ground.material.color.set('#ffffff').lerp(night,darkness)
      material.emissiveIntensity = proposed.emissiveIntensity = 1-.985*darkness
    },
    planAt(ray) {
      const hit = ray.intersectObject(group).find(h=>h.object.visible)
      if (hit?.object!==ground) return hit?.object.userData.plan
      return plans.find(({lot})=>contains(lot,[hit.point.x,hit.point.z]))
    },
    orient(look) {
      for (const {mesh,clear} of blocks) mesh.visible = clear(look)
    },
  }
}
