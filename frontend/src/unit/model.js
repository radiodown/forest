import { equipment } from './equipment.js'
import { electrical } from './electrical.js'
import { finishes } from './finishes.js'
import { roomFaces } from './roomSurfaces.js'
import { Group, MeshBasicMaterial } from 'three'
import { batch, repaint } from './geometry.js'
import { finishSheets, surfaceMaterial } from './materials.js'
import { lights, structure } from './structure.js'
import { fittings } from './fittings.js'
import { clearAt } from './movement.js'
import { sunLayer } from './sunlight.js'
import { drawing, shownForPlan } from './options.js'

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

// The caller owns the finish sheets and can share them between models.
export function buildModel(plan,sheets=finishSheets()) {
  const layers = new Map()
  const ceilingLamps=[], taskLamps=[]
  function layer(id,flipX=false,swap=false) {
    const key=[id,flipX,swap].join()
    if (!layers.has(key)) layers.set(key,{id,flipX,swap,parts:{
      base:batch(), upper:batch(id==='overhead'?taskLamps:null), slice:batch(),
      roof:batch(id==='shell'?ceilingLamps:null), glass:batch(),
    }})
    return layers.get(key).parts
  }
  const f=finishes(plan), faces=roomFaces(plan)
  const portals = structure(layer('shell'),plan,f,faces)
  const boxLights=lights(layer,plan,f,faces)
  const kitchenLights=fittings(layer,plan,f,faces)
  const sockets=electrical(layer('electrical'),plan,faces)
  const controls=equipment(layer('equipment'),plan,faces,sockets)
  const surface = surfaceMaterial(plan,sheets,{boxLights,kitchenLights,controls,ceilingLamps,taskLamps,
    blockers:portals.blockers})
  const root = new Group()
  if (plan.mirrored) {
    root.scale.x = -1
    root.position.x = plan.width
  }
  const clearGlass = new MeshBasicMaterial({color:'#8ba9ac',transparent:true,opacity:.23,depthWrite:false,toneMapped:false})
  // Interior sliders are nearly colourless, even where two leaves overlap.
  const screenGlass=clearGlass.clone()
  screenGlass.color.set('#bcbab2')
  screenGlass.opacity=.08
  // The panes between a room and the view, which take less of a tint once
  // there is something to see behind them.
  const windowGlass = clearGlass.clone()
  const display=plan.fittings.find(f=>f.display)?.display
  const bronze=display?.style==='flap'
  const cabinetGlass=display && display.style!=='open' ? new MeshBasicMaterial({
    color:bronze?'#342625':'#d0b893',opacity:bronze ? .56 : .18,transparent:true,depthWrite:false,toneMapped:false,
  }) : null
  function attach(part,material=surface.material) {
    const mesh = part.mesh(material)
    if (material===surface.material) mesh.layers.enable(sunLayer)
    root.add(mesh)
    return mesh
  }
  const pieces=[]
  for (const {id,flipX,swap,parts} of layers.values()) {
    for (const [level,part] of Object.entries(parts)) {
      if (part.empty) continue
      const glazing=id==='tall'?cabinetGlass:id==='shell'?windowGlass:clearGlass
      const mesh=attach(part,level==='glass'?glazing:surface.material)
      mesh.name=id+'/'+level
      if (flipX || swap) orient(mesh,flipX,swap)
      pieces.push({id,level,mesh})
    }
  }
  const doors = portals.doors.map(({open,closed,openLow,closedLow,openGlass,closedGlass,rooms,at,screen,closedSpan,head})=>({
    closedSpan,head,
    open:attach(open),closed:attach(closed),openLow:attach(openLow),closedLow:attach(closedLow),isOpen:true,rooms,at,screen,
    openGlass:openGlass ? attach(openGlass,screen?screenGlass:clearGlass) : null,
    closedGlass:closedGlass ? attach(closedGlass,screen?screenGlass:clearGlass) : null,
  }))
  const windows=portals.windows.map(({sashes,...bay})=>({
    ...bay,sashes:sashes.map(({frame,glass,...sash})=>({
      ...sash,opening:bay.opening,side:bay.side,room:bay.room,
      frame:attach(frame),glass:attach(glass,windowGlass),isOpen:false,
    })),
  }))
  const sashes=windows.flatMap(bay=>bay.sashes)
  const obstacles = []
  const visiblePanels = new Map()
  let fullHeight=false, selection, previous, revision=0
  function update() {
    revision++
    obstacles.length = 0
    visiblePanels.clear()
    for (const door of doors) {
      door.open.visible = fullHeight && door.isOpen
      door.closed.visible = fullHeight && !door.isOpen
      door.openLow.visible = !fullHeight && door.isOpen
      door.closedLow.visible = !fullHeight && !door.isOpen
      if (door.openGlass) door.openGlass.visible=door.open.visible
      if (door.closedGlass) door.closedGlass.visible=door.closed.visible
      for (const panel of [door.open,door.closed,door.openLow,door.closedLow,door.openGlass,door.closedGlass])
        if (panel?.visible) visiblePanels.set(panel,door)
    }
    for (const sash of sashes) {
      sash.frame.visible=sash.glass.visible=fullHeight
      if (!fullHeight) continue
      visiblePanels.set(sash.frame,sash)
      visiblePanels.set(sash.glass,sash)
    }
    for (const part of root.children) if (part.visible)
      obstacles.push(...part.userData.obstacles)
    surface.update(root.children,doors)
  }
  function show({inside=false,layout=drawing,cutaway=true}={}) {
    if (selection!==layout.finishes) {
      selection=layout.finishes
      const active=selection?finishes(plan,selection):f
      for (const mesh of root.children) repaint(mesh,active)
      revision++
      // A swatch change alone leaves the shadow volume and walking bounds intact.
      if (previous && previous.inside===inside && previous.cutaway===cutaway &&
          previous.shown===layout.shown && previous.powerOnly===layout.powerOnly) return
    }
    previous={inside,cutaway,shown:layout.shown,powerOnly:layout.powerOnly}
    const shown=shownForPlan(plan,layout.shown,layout.powerOnly)
    fullHeight = inside || !cutaway
    const levels={base:true,upper:fullHeight,glass:fullHeight,slice:!fullHeight,roof:inside,
      bidetCord:!!shown.bath}
    for (const {id,level,mesh} of pieces) {
      mesh.visible=(id==='shell' || !!shown[id]) && levels[level]
    }
    const {uniforms}=surface.material
    uniforms.controlsOn.value=fullHeight && !!shown.equipment
    uniforms.vanityOn.value=fullHeight && !!shown.vanity
    uniforms.coveLight.value = inside && !!plan.selection.lightLiving
    uniforms.cabinetLight.value = plan.key==='84A' && fullHeight && !!shown.overhead && !plan.selection?.kitchen
    uniforms.taskLightsOn.value=inside && !!shown.overhead
    uniforms.stripCount.value = fullHeight && shown.overhead && kitchenLights ? kitchenLights.strips.length : 0
    uniforms.displayOn.value = fullHeight && !!shown.tall && uniforms.displayRun.value.z>0
    update()
  }
  // Movable furniture, as meshes in plan coordinates. See decor/furnish.js.
  let furniture=[]
  function furnish(meshes) {
    root.remove(...furniture)
    furniture=meshes
    if (meshes.length) root.add(...meshes)
    update()
  }
  function pickPanel(ray) {
    // Check walls and furniture only when the pointer actually hits a visible leaf.
    const hit=ray.intersectObjects([...visiblePanels.keys()],false)[0]
    if (!hit) return
    for (const {mesh} of pieces) {
      if (mesh.visible && ray.intersectObject(mesh,false)[0]?.distance<hit.distance) return
    }
    return visiblePanels.get(hit.object)
  }
  function pickDoor(ray) {
    const panel=pickPanel(ray)
    if (panel?.rooms) return panel
  }
  function toggleSash(sash) {
    const {frame,glass,opening,shift}=sash
    const axis=opening.vertical?'z':'x'
    const i=opening.vertical?2:0
    const delta=sash.isOpen?-shift:shift
    sash.isOpen=!sash.isOpen
    revision++
    frame.position[axis]=glass.position[axis]=sash.isOpen?shift:0
    // Ambient occlusion uses unreflected plan coordinates, independent of
    // mesh transforms. The fixed outer window still blocks the whole bay.
    for (const bounds of frame.userData.occluders)
      for (const point of bounds) point[i]+=delta
    surface.update(root.children,doors)
  }
  function toggleDoor(door,eye) {
    const next = door.isOpen ? door.closed : door.open
    if (eye && !clearAt(eye.x,eye.z,next.userData.obstacles)) return false
    door.isOpen = !door.isOpen
    update()
    return true
  }
  function dispose() {
    for (const part of root.children) part.geometry.dispose()
    clearGlass.dispose()
    screenGlass.dispose()
    windowGlass.dispose()
    cabinetGlass?.dispose()
    surface.dispose()
  }
  function lookThrough(open) { windowGlass.opacity=open ? .05 : clearGlass.opacity }
  return {root,furnish,decorate:surface.decorate,doors,windows,lookThrough,sashes,sockets,controls,obstacles,show,pickPanel,pickDoor,toggleDoor,toggleSash,dispose,
    blocked:surface.blocked, wallBlocked:surface.wallBlocked, lighting:surface.lighting,
    // Changes with anything that shows, hides, moves or repaints a surface.
    get revision() { return revision }}
}
