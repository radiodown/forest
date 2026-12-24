import { equipment } from './equipment.js'
import { finishes } from './finishes.js'
import { roomFaces } from './roomSurfaces.js'
import { hasShowroom } from './types.js'
import { Group, MeshBasicMaterial } from 'three'
import { batch, repaint } from './geometry.js'
import { surfaceMaterial } from './materials.js'
import { lights, structure } from './structure.js'
import { decorate } from './interior.js'
import { fittings } from './fittings.js'
import { clearAt } from './movement.js'
import { drawing, shownForPlan } from './options.js'

// All transforms are local to the unmirrored plan. Always start with the
// original footprints so repeated slider changes never compound rounding.
function resizable(mesh,x,z) {
  const {obstacles,occluders} = mesh.userData
  let previous=1
  return scale=>{
    if (previous===scale) return
    previous=scale
    const dx=x*(1-scale), dz=z*(1-scale)
    mesh.scale.setScalar(scale)
    mesh.position.set(dx,0,dz)
    mesh.userData.obstacles=obstacles.map(([l,t,w,d])=>
      [l*scale+dx,t*scale+dz,w*scale,d*scale])
    mesh.userData.occluders=occluders.map(([min,max])=>[
      [min[0]*scale+dx,min[1]*scale,min[2]*scale+dz],
      [max[0]*scale+dx,max[1]*scale,max[2]*scale+dz],
    ])
  }
}

// Plumbing is authored against the left wall. Reflect or transpose a
// whole batch once, including its collision and ambient shadow bounds.
function orient(mesh,flipX,swap) {
  mesh.scale.x=(flipX?-1:1)*(swap?-1:1)
  if (swap) mesh.rotation.y=Math.PI/2
  const rect=([x,z,w,d])=>{
    if (flipX) x=-x-w
    return swap?[z,x,d,w]:[x,z,w,d]
  }
  const data=mesh.userData
  data.obstacles=data.obstacles.map(rect)
  data.occluders=data.occluders.map(([[x,y,z],[r,h,b]])=>{
    const [u,v,w,d]=rect([x,z,r-x,b-z])
    return [[u,y,v],[u+w,h,v+d]]
  })
}

export function buildModel(plan,onReady) {
  const layers = new Map()
  function layer(id,x=0,z=0,flipX=false,swap=false) {
    const key=[id,x,z,flipX,swap].join()
    if (!layers.has(key)) layers.set(key,{id,x,z,flipX,swap,parts:{
      base:batch(), upper:batch(), slice:batch(), roof:batch(), glass:batch(),
    }})
    return layers.get(key).parts
  }
  const f=finishes(plan), faces=roomFaces(plan)
  const portals = structure(layer('shell'),plan,f,faces)
  lights(layer,plan,f,faces)
  fittings(layer,plan,f)
  equipment(layer('equipment'),plan,faces)
  const showroom=hasShowroom(plan.key)
  if (showroom) decorate(layer,plan)
  const surface = surfaceMaterial(plan,onReady)
  const root = new Group()
  if (plan.mirrored) {
    root.scale.x = -1
    root.position.x = plan.width
  }
  const clearGlass = new MeshBasicMaterial({color:'#8ba9ac',transparent:true,opacity:.23,depthWrite:false})
  const display=plan.fittings.find(f=>f.display)?.display
  const bronze=display?.style==='flap'
  const cabinetGlass=display && display.style!=='open' ? new MeshBasicMaterial({
    color:bronze?'#342625':'#d0b893',opacity:bronze ? .56 : .18,transparent:true,depthWrite:false,
  }) : null
  function attach(part,material=surface.material) {
    const mesh = part.mesh(material)
    root.add(mesh)
    return mesh
  }
  const pieces=[]
  for (const {id,x,z,flipX,swap,parts} of layers.values()) {
    for (const [level,part] of Object.entries(parts)) {
      if (part.empty) continue
      const glazing=id==='tall'?cabinetGlass:clearGlass
      const mesh=attach(part,level==='glass'?glazing:surface.material)
      mesh.name=id+'/'+level
      if (flipX || swap) orient(mesh,flipX,swap)
      pieces.push({id,level,mesh,resize:x || z ? resizable(mesh,x,z) : null})
    }
  }
  const doors = portals.map(({open,closed,openLow,closedLow,openGlass,closedGlass,rooms,at})=>({
    open:attach(open),closed:attach(closed),openLow:attach(openLow),closedLow:attach(closedLow),isOpen:true,rooms,at,
    openGlass:openGlass && !openGlass.empty ? attach(openGlass,clearGlass) : null,
    closedGlass:closedGlass && !closedGlass.empty ? attach(closedGlass,clearGlass) : null,
  }))
  const obstacles = []
  let fullHeight=false, selection, previous
  function update() {
    obstacles.length = 0
    for (const door of doors) {
      door.open.visible = fullHeight && door.isOpen
      door.closed.visible = fullHeight && !door.isOpen
      door.openLow.visible = !fullHeight && door.isOpen
      door.closedLow.visible = !fullHeight && !door.isOpen
      if (door.openGlass) door.openGlass.visible=door.open.visible
      if (door.closedGlass) door.closedGlass.visible=door.closed.visible
    }
    for (const part of root.children) if (part.visible)
      obstacles.push(...part.userData.obstacles)
    surface.update(root.children)
  }
  function show({inside=false,layout=drawing,cutaway=true}={}) {
    const {sizes}=layout
    if (selection!==layout.finishes) {
      selection=layout.finishes
      const active=selection?finishes(plan,selection):f
      for (const mesh of root.children) repaint(mesh,active)
      // A swatch change alone leaves the shadow volume and walking bounds intact.
      if (previous && previous.inside===inside && previous.cutaway===cutaway &&
          previous.shown===layout.shown && previous.sizes===sizes) return
    }
    previous={inside,cutaway,shown:layout.shown,sizes}
    const shown=shownForPlan(plan,layout.shown)
    fullHeight = inside || !cutaway
    const levels={base:true,upper:fullHeight,glass:fullHeight,slice:!fullHeight,roof:inside}
    for (const {id,level,mesh,resize} of pieces) {
      const enabled=id==='shell' || (id==='flat' ? !shown.ceiling : shown[id])
      mesh.visible=!!enabled && levels[level]
      if (mesh.visible && resize) resize((sizes[id]??100)/100)
    }
    const {uniforms}=surface.material
    uniforms.coveLight.value = showroom && inside && !!shown.ceiling
    uniforms.cabinetLight.value = showroom && fullHeight && !!shown.overhead && !plan.selection?.kitchen
    uniforms.displayOn.value = fullHeight && !!shown.tall && uniforms.displayRun.value.z>0
    uniforms.floorLamp.value = showroom && !!shown.accents
    uniforms.headLight.value = showroom && fullHeight && !!shown.panel
    uniforms.bedsideScale.value = showroom && shown.stands ? (sizes.stands??100)/100 : 0
    update()
  }
  function toggleDoor(door,eye) {
    const next = door.isOpen ? door.closed : door.open
    if (!clearAt(eye.x,eye.z,next.userData.obstacles)) return false
    door.isOpen = !door.isOpen
    update()
    return true
  }
  function dispose() {
    for (const part of root.children) part.geometry.dispose()
    clearGlass.dispose()
    cabinetGlass?.dispose()
    surface.dispose()
  }
  return {root,doors,obstacles,show,toggleDoor,dispose}
}
