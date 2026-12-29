import { siteStep, watchZoomLimit } from '../../zoom.js'
import {
  Box3, Color, DirectionalLight, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial,
  OrthographicCamera, PCFShadowMap, PlaneGeometry, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { perimeter } from '../landscape.js'
import { createRefiner, shiftProjection } from '../../render/refine.js'
import { requestShaders, shadersReady } from '../../render/shaders.js'
import { sunAt } from '../siteMetrics.js'
import { toWorld } from './geometry.js'
import { facilityAt, hoverTargets, tintFacility } from './hover.js'
import { grounds } from './grounds.js'
import { neighborhood } from './neighborhood.js'
import { lightWindows, nightAt } from './night.js'
import { outdoorLights } from './outdoorLights.js'
import { basement, entryPoint, garage } from './basement.js'
import { places } from './places.js'
import { createSkylight } from './skylight.js'
import { attachLifts, facadeMaterial, facadeTexture, homeWindow, shadowOnly, towerGeometry } from './towers.js'

const rad = Math.PI/180
const distance = 1350
const smallPlants = 2
const clamp = MathUtils.clamp
// Slightly wider than the real disc of .27 degrees, to stand in for haze.
const sunRadius = .0065, goldenAngle = Math.PI*(3-Math.sqrt(5))

const moveKeys = ['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE']

// Translate both ends of the view, on the horizontal plane or straight up
// and down. The camera's azimuth still defines forward when the plan is
// viewed straight down. Q and E thus move the point that a drag turns around.
export function moveSiteCamera(orbit,keys,seconds) {
  const right = Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
  const forward = Number(keys.has('KeyW'))-Number(keys.has('KeyS'))
  const rise = Number(keys.has('KeyE'))-Number(keys.has('KeyQ'))
  if (!right && !forward && !rise) return
  const camera = orbit.object
  const span = Math.min(camera.right-camera.left,camera.top-camera.bottom)/camera.zoom
  const offset = new Vector3(right,rise,-forward).normalize()
    .applyAxisAngle(camera.up,orbit.getAzimuthalAngle()).multiplyScalar(span*.45*seconds)
  camera.position.add(offset)
  orbit.target.add(offset)
  orbit.update()
}

function sunSource(highQuality) {
  const light = new DirectionalLight(highQuality ? '#ffeed6' : '#fff3dd',2)
  light.castShadow = true
  light.shadow.camera.layers.enable(shadowOnly)
  Object.assign(light.shadow.camera,{left:-405,right:405,bottom:-405,top:405,near:80,far:1200})
  light.shadow.mapSize.setScalar(highQuality && !matchMedia('(pointer: coarse)').matches ? 4096 : 2048)
  light.shadow.normalBias = .45
  light.shadow.bias = -.00015
  light.shadow.radius = 2
  return light
}

export function createSiteViewer(host, buildings, saved, ui) {
  const highQuality = !!ui.highQuality
  const renderer = new WebGLRenderer({alpha:true,antialias:true})
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const canvas = renderer.domElement
  canvas.dataset.quality = highQuality ? 'high' : 'standard'
  canvas.setAttribute('aria-label','단지 3D · WASD 또는 오른쪽 드래그로 이동, Q와 E로 시점 높이 조절, 드래그로 회전, 휠로 확대')
  canvas.tabIndex = 0
  const scene = new Scene()
  const sky = highQuality ? new HemisphereLight('#dceeff','#e6dccc',1.8) : new HemisphereLight('#edf6ff','#f3eee8',1.8)
  const daylight = sky.color.clone(), reflected = sky.groundColor.clone()
  const moon = new Color('#9ebef4'), shade = new Color('#7383a6')
  const lights = outdoorLights()
  const sun = sunSource(highQuality)
  sun.shadow.camera.layers.enable(smallPlants)
  const skylight = highQuality ? createSkylight(sky,matchMedia('(pointer: coarse)').matches ? 512 : 1024) : null
  if (skylight) {
    for (const layer of [shadowOnly,smallPlants]) skylight.light.shadow.camera.layers.enable(layer)
    scene.add(skylight.light)
  }
  const atlas = facadeTexture()
  const floors = new Map()
  scene.add(sky,sun,sun.target)
  const towers = new Map()
  const targets = new Map()
  const marker = new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({color:'#ffb32e'}))
  scene.add(marker)
  const extent = perimeter.concat([[227,574]]).map(p=>{
    const [x,z] = toWorld(p)
    return new Vector3(x,0,z)
  })
  for (const building of buildings) {
    const {geometry,center,anchor,lobbyStart} = towerGeometry(building.id,lights)
    const mesh = new Mesh(geometry,facadeMaterial(atlas,highQuality))
    mesh.castShadow = mesh.receiveShadow = true
    mesh.name = building.id
    lightWindows(mesh,'estate',lights.windows)
    lights.receive(mesh.material)
    skylight?.receive(mesh.material)
    scene.add(mesh)
    mesh.userData.building = building.id
    // The tower already supplies the highlight and click action for its lobby.
    mesh.userData.runs = [{start:lobbyStart,facility:{name:building.name+' 현관',parts:[]}}]
    const label = host.querySelector('[data-building="'+building.id+'"]')
    const entries = {}
    for (const floor of ['B1','B2']) {
      const [x,z] = entryPoint(floor,building.id,anchor)
      entries[floor] = new Vector3(x,garage[floor]+1.4,z)
    }
    towers.set(building.id,{mesh,anchor,center,label,entries})
    const {min,max} = geometry.boundingBox
    for (const x of [min.x,max.x]) for (const z of [min.z,max.z]) extent.push(new Vector3(x,max.y,z))
  }
  host.prepend(canvas)
  const camera = new OrthographicCamera(-200,200,200,-200,1,3000)
  camera.layers.enable(smallPlants)
  const orbit = new OrbitControls(camera,canvas)
  orbit.minPolarAngle = .001
  orbit.maxPolarAngle = 82*rad
  orbit.rotateSpeed = .65
  orbit.minZoom = .12
  orbit.maxZoom = 42
  orbit.zoomToCursor = true
  const ray = new Raycaster()
  const pointer = new Vector2()
  const events = new AbortController()
  const listen = (name,fn,target=canvas)=>target.addEventListener(name,fn,{signal:events.signal})
  const keys = new Set()
  let lastMove = 0
  function stopMoving() {
    keys.clear()
    lastMove = 0
  }
  let selected = ui.home.buildingId, hover, down, frame, width, height, clear = 1, sharpness = 1
  let mode = saved?.mode ?? 'all', transition
  let closeUp = saved?.closeUp ?? false
  let place = places.find(p=>p.id===saved?.place)
  let removeLifts, facility, tinted = true, restoreTint, hoverFrame, mouse
  let ready = false, hidden = false
  const look = new Vector3()
  const sunlightOffset = new Vector3()
  let lighting, backdrop, darkness = 0

  // The sun is a disc. Move the light across it while the picture rests, so
  // that shadows soften with the distance to whatever casts them, and the
  // steps of the shadow map disappear. The last sample is back in the centre.
  const sunAxes = [new Vector3(),new Vector3()]
  function placeSun(radius=0,angle=0) {
    sun.position.copy(sunlightOffset)
    if (radius) {
      const [u,v] = sunAxes
      const length = sunlightOffset.length()
      u.set(sunlightOffset.z,0,-sunlightOffset.x).normalize()
      v.crossVectors(sunlightOffset,u).normalize()
      sun.position.addScaledVector(u,length*radius*Math.cos(angle)).addScaledVector(v,length*radius*Math.sin(angle))
    }
    sun.position.add(sun.target.position)
    renderer.shadowMap.needsUpdate = true
  }
  const refiner = createRefiner(renderer,{
    count:highQuality ? 24 : 16,
    // Moving the pointer must not disturb the light of the resting picture.
    highlight:highQuality ? ()=>{
      if (!facility && !hover) return false
      tint(true)
      renderer.render(scene,camera)
      return true
    } : undefined,
    sample(x,y,i,count) {
      if (highQuality) tint(false)
      if (i<0) return renderer.render(scene,camera)
      if (sun.visible) placeSun(i<count-1 ? sunRadius*Math.sqrt((i+.5)/(count-1)) : 0,i*goldenAngle)
      shiftProjection(camera,x,y,canvas.width,canvas.height)
      renderer.render(scene,camera)
      camera.updateProjectionMatrix()
    },
    restore:placeSun,
    resolution(scale) {
      if (scale===sharpness) return false
      sharpness = scale
      if (scale===1) camera.layers.enable(smallPlants)
      resizeBuffer()
      return true
    },
    complete:()=>floors.has(place?.level ?? 'G'),
  })
  function invalidate() {
    refiner.interrupt()
    if (ready && !hidden && !frame) frame = requestAnimationFrame(render)
  }
  // Compile the shaders before the first picture. Draw nothing until then.
  async function prepare() {
    requestShaders(renderer,scene,camera)
    if (!await shadersReady(renderer)) return
    ready = true
    if (!hidden) render(performance.now())
    ui.onReady()
  }
  function paintTowers() {
    const detail = closeUp && !removeLifts
    for (const [id,{mesh,label}] of towers) {
      const active = !place && id===selected, lit = tinted && id===hover
      mesh.material.color.set(active ? detail ? '#e3f0ff' : '#70baff' : lit ? '#ffe39b' : '#ffffff')
      mesh.material.emissive.set(active && !detail ? '#103963' : !active && lit ? '#382209' : '#000000')
      label.dataset.hover = id===hover
    }
  }
  function colors() {
    paintTowers()
    invalidate()
  }
  // Put the highlight on the model, or take it off for a neutral frame.
  function tint(on) {
    if (on===tinted) return
    tinted = on
    restoreTint?.()
    restoreTint = on && facility ? tintFacility(facility) : null
    paintTowers()
  }
  function setLifts(shafts) {
    if (!shafts.length && !removeLifts) return
    removeLifts?.()
    removeLifts = shafts.length && !place ? attachLifts(towers.get(selected).mesh,shafts) : null
    colors()
  }
  function setWindow(home) {
    const bay = homeWindow(home)
    marker.position.copy(bay.position)
    marker.scale.set(bay.width,2.15,1)
    marker.rotation.y = bay.normal[0]*Math.PI/2
    ui.pin.textContent = (home.floor*100+home.line)+'호'
  }
  function loadFloor(level,cad) {
    if (level!==(place?.level ?? 'G') || floors.has(level)) return
    const group = level==='G' ? grounds(highQuality,skylight?.receive,lights) : basement(level,cad)
    group.name = level
    floors.set(level,group)
    const meshes = hoverTargets(group)
    if (level==='G') {
      if (highQuality) group.traverse(mesh=>{
        if (mesh.isInstancedMesh && (mesh.name==='shrub' || mesh.name==='trunk'))
          mesh.layers.set(smallPlants)
      })
      for (const {mesh} of towers.values()) meshes.push(mesh)
      // Add after collecting pick targets so the backdrop never intercepts a click.
      backdrop = neighborhood()
      backdrop.shade(darkness)
      group.add(backdrop.group)
    }
    if (skylight && level==='G') {
      backdrop.group.traverse(mesh=>{ if (mesh.isMesh) skylight.receive(mesh.material) })
      skylight.refresh()
    }
    targets.set(level,meshes)
    scene.add(group)
    refiner.load()
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  function focusDisplay(focus,space) {
    clearHover()
    closeUp = focus
    place = space
    ui.onPlace(place?.id ?? '')
    host.dataset.focused = focus
    marker.visible = focus
    const level = place?.level ?? 'G'
    ui.onSheet(floors.has(level) ? '' : level)
    for (const [id,group] of floors) group.visible = id===level
    for (const {mesh} of towers.values()) {
      mesh.visible = level==='G'
      mesh.layers.set(0)
    }
    // Reuse the shadow map but concentrate it at the plaza when inspecting
    // details. The light direction and tower shadows remain unchanged.
    const reach = place ? Math.max(49,place.w*.94) : 405
    const [x,z] = place ? toWorld(place.point) : [0,0]
    sun.target.position.set(x,0,z)
    sun.position.copy(sunlightOffset).add(sun.target.position)
    Object.assign(sun.shadow.camera,{left:-reach,right:reach,bottom:-reach,top:reach})
    sun.shadow.camera.updateProjectionMatrix()
    if (skylight) {
      skylight.open = level==='G'
      if (level==='G') skylight.cover(sun.target.position,reach)
    }
    sun.shadow.normalBias = place ? .039 : .45
    sun.shadow.bias = place ? -.000018 : -.00015
    if (lighting) sunlight(...lighting)
    renderer.shadowMap.needsUpdate = true
    colors()
  }
  function positionLabels() {
    const placed = []
    const point = new Vector3()
    const compact = width<600
    ui.pin.hidden = true
    if (closeUp) {
      point.copy(marker.position).project(camera)
      const x = (point.x+1)*width/2, y = (1-point.y)*height/2
      const facing = Math.cos(orbit.getAzimuthalAngle()-marker.rotation.y)>.05
      if (facing && x>0 && x<width && y>48 && y<height) {
        ui.pin.hidden = false
        ui.pin.style.transform = 'translate('+Math.round(x)+'px,'+Math.round(y)+'px)'
        placed.push([x,y-14,29])
      }
    }
    const ordered = [selected,...[...towers.keys()].filter(id=>id!==selected)]
    for (const id of ordered) {
      const {anchor,label,entries} = towers.get(id)
      point.copy(entries[place?.level] ?? anchor).project(camera)
      const x = Math.round((point.x+1)*width/2)
      const wide = id===selected && removeLifts
      const y = Math.round((1-point.y)*height/2)-(wide && orbit.getPolarAngle()<.25 ? 6 : 0)
      const margin = wide ? (compact ? 36 : 45) : compact ? 16 : place?.level ? 19 : 22
      const detail = place && (!place.level || 400/camera.zoom<77)
      const skip = detail || (closeUp && id!==selected) || x<margin || x>width-margin || y<29 || y>height+4
      // On portrait plans neighbouring entrances are often only a few
      // pixels too close. Shift the badge, never the underlying CAD point.
      const offsets = compact && place?.level ? [0,4,-4,8,-8,12,-12] : [0]
      const gap = compact ? 22 : 27
      const dy = skip ? undefined : offsets.find(d=>y+d>=25 && y+d<=height+4 &&
        !placed.some(([u,v,half])=>Math.abs(u-x)<margin+half && Math.abs(v-y-d)<gap))
      label.hidden = dy===undefined
      if (label.hidden) continue
      label.style.transform = 'translate('+x+'px,'+(y+dy)+'px) translate(-50%,-100%)'
      placed.push([x,y+dy,margin])
    }
    ui.compass.style.transform = 'rotate('+(orbit.getAzimuthalAngle()/rad-32)+'deg)'
  }
  function pose() {
    return {mode, target:orbit.target.toArray(), yaw:orbit.getAzimuthalAngle(),
      polar:orbit.getPolarAngle(), zoom:camera.zoom, id:selected,closeUp,place:place?.id}
  }
  function setPose({target,yaw,polar,zoom}) {
    orbit.target.fromArray(target)
    camera.position.setFromSphericalCoords(distance,polar,yaw).add(orbit.target)
    camera.zoom = clamp(zoom,orbit.minZoom,orbit.maxZoom)
    camera.updateProjectionMatrix()
    orbit.update()
    camera.updateMatrixWorld()
  }
  const updateZoomLimit = watchZoomLimit(camera, orbit, ui.zoomLimit)
  function render(now) {
    frame = 0
    refiner.begin(now)
    if (keys.size) {
      const elapsed = lastMove ? Math.min(.085,(now-lastMove)/1000) : 1/60
      lastMove = now
      moveSiteCamera(orbit,keys,elapsed)
    }
    if (transition) {
      const {from,to,start} = transition
      const t = clamp((now-start)/420,0,1)
      const k = t*t*(3-2*t)
      const turn = to.yaw-from.yaw
      setPose({
        target:from.target.map((n,i)=>MathUtils.lerp(n,to.target[i],k)),
        yaw:from.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*k,
        polar:MathUtils.lerp(from.polar,to.polar,k),
        zoom:from.zoom*(to.zoom/from.zoom)**k,
      })
      if (t>=1) transition = null
      else invalidate()
    }
    updateZoomLimit()
    // In close-up cut away foreground towers, keeping their cast shadows
    // and the unoccluded context behind the selected building.
    if ((closeUp || place) && !place?.level && mode==='free' && 400/camera.zoom>235) focusDisplay(false)
    if (place && !place.level) {
      camera.getWorldDirection(look)
      for (const {mesh,center} of towers.values()) {
        const visible = (center.x-orbit.target.x)*look.x+(center.z-orbit.target.z)*look.z>1
        mesh.layers.set(visible ? 0 : shadowOnly)
      }
    } else if (closeUp) {
      camera.getWorldDirection(look)
      const depth = look.dot(towers.get(selected).center)
      for (const {mesh,center} of towers.values()) {
        const visible = look.dot(center)>=depth-1
        mesh.layers.set(visible ? 0 : shadowOnly)
      }
    }
    if (!place?.level) {
      backdrop?.orient(camera.getWorldDirection(look))
      const span = 400/camera.zoom
      // A few pixels per crown in a moving overview. Keep the shadows,
      // then restore trunks and shrubs with the first sharp frame.
      if (sharpness<1 && span>300) camera.layers.disable(smallPlants)
      else camera.layers.enable(smallPlants)
      floors.get('G')?.userData.focusLeaves?.(orbit.target.x,orbit.target.z,span<180 ? Math.max(45,span*.84) : 0)
    }
    tint(true)
    renderer.render(scene,camera)
    positionLabels()
    refiner.end(now)
  }

  function move(to,animate) {
    stopMoving()
    transition = null
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) setPose(to)
    else transition = {from:pose(),to,start:performance.now()}
    invalidate()
  }
  function frameView(next) {
    if (next!=='top') ui.onLifts(next==='building')
    fitView(next,true)
  }
  function fitView(next,animate) {
    mode = next
    const focus = next==='building', top = next==='top'
    const space = places.find(p=>p.id===next)
    focusDisplay(focus,space)
    if (space) {
      const [x,z] = toWorld(space.point)
      const portraitPlan = space.level && space.w>600 && width<height
      const [w,h] = portraitPlan ? [space.h,space.w] : [space.w,space.h]
      const zoom = Math.min(400*width/height/w,400*clear/h)
      // Use spare portrait height for the buildings behind the street
      // instead of empty space in front of the edge of the site model.
      const street = space.id.startsWith('gate') || space.id==='west'
      const lift = street && width<height ? (400/zoom-space.h)*.25 : 0
      move({target:[x,(space.y ?? 0)+lift,z],yaw:(portraitPlan?90:space.yaw)*rad,polar:space.polar*rad,zoom},animate)
      return
    }
    const tall = width/height<.9
    const front = marker.rotation.y ? 66 : 24
    const yaw = (top ? 0 : focus ? front : tall ? 76 : 19)*rad
    const polar = top ? .001 : (focus ? 69 : 47)*rad
    const {mesh,center} = towers.get(selected)
    // Measure the projection of the actual site instead of fitting a sphere.
    // The diagonal boundary and tower heights matter on a portrait display.
    const fit = new OrthographicCamera()
    fit.position.setFromSphericalCoords(distance,polar,yaw)
    fit.lookAt(0,0,0)
    fit.updateMatrixWorld()
    const projected = focus ? mesh.geometry.boundingBox.clone().applyMatrix4(fit.matrixWorldInverse)
      : new Box3().setFromPoints(extent.map(p=>p.clone().applyMatrix4(fit.matrixWorldInverse)))
    const size = projected.getSize(new Vector3())
    const target = focus ? center.clone() : projected.getCenter(new Vector3()).applyMatrix4(fit.matrixWorld)
    const margin = focus ? .83 : .94
    const room = Math.max(.55,Math.min(clear,1-72/height))
    // Leave the rightmost tower labels clear of the zoom buttons on phones.
    const reserve = !focus && width<540 && width<height ? 50 : 0
    const zoom = Math.min(400*(width-reserve)/height*margin/size.x,400*Math.min(margin,room)/size.y)
    if (reserve) target.addScaledVector(new Vector3(1,0,0).applyQuaternion(fit.quaternion),reserve/2/(zoom*height/400))
    if (!focus) target.addScaledVector(new Vector3(0,1,0).applyQuaternion(fit.quaternion),10/(zoom*height/400))
    move({target:target.toArray(),yaw,polar,zoom},animate)
  }
  function resizeBuffer() {
    const ratio = Math.min(2,window.devicePixelRatio,Math.sqrt(3000000/(width*height)))*sharpness
    // Setting the size clears the picture, even if it stays the same.
    if (canvas.width===Math.floor(width*ratio) && canvas.height===Math.floor(height*ratio)) return
    renderer.setDrawingBufferSize(width,height,ratio)
  }
  // The view stays loaded behind another tab. Give back everything that it
  // only draws into, more than half of its graphics memory.
  function hide() {
    stopMoving()
    clearHover()
    hidden = true
    cancelAnimationFrame(frame)
    frame = 0
    refiner.pause()
    renderer.setDrawingBufferSize(1,1,1)
    sun.shadow.dispose()
    renderer.shadowMap.needsUpdate = true
    // Without another frame, all this would still wait to be carried out.
    renderer.getContext().flush()
  }
  // Follow the size of the view, which is nothing at all behind another tab.
  // Setting the size clears the canvas, so draw before the browser shows it.
  function refit() {
    if (!host.clientWidth || !host.clientHeight) return hide()
    const resized = host.clientWidth!==width || host.clientHeight!==height
    // The observer begins with the size that is already in use.
    if (!resized && !hidden) return
    if (resized) resize()
    present()
  }
  function present() {
    hidden = false
    resizeBuffer()
    if (!ready || refiner.recall()) return
    cancelAnimationFrame(frame)
    render(performance.now())
  }
  function resize() {
    clearHover()
    const first = !width
    width = host.clientWidth
    height = host.clientHeight
    // Share of the height left between bars that float over both ends of the canvas.
    clear = Math.max(.4,1-2*(parseFloat(getComputedStyle(host).getPropertyValue('--covered'))||0)/height)
    resizeBuffer()
    camera.right = 200*width/height
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    if (mode!=='free') fitView(mode,false)
    else if (first) setPose(saved)
    invalidate()
  }
  function entrance(id) {
    if (!place?.level) return
    const floor = place.level
    mode = 'free'
    focusDisplay(false,places.find(p=>p.id===floor.toLowerCase()))
    move({target:towers.get(id).entries[floor].toArray(),yaw:0,polar:36*rad,
      zoom:Math.min(400*width/height/48,400/35)},true)
  }
  function select(home) {
    const id = home.buildingId
    const same = selected===id
    const oldAngle = marker.rotation.y
    setWindow(home)
    if (same && closeUp && mode==='building' && oldAngle===marker.rotation.y) {
      invalidate()
      return
    }
    selected = id
    colors()
    if (place?.level && !same) return entrance(id)
    const p = towers.get(id).center.clone().project(camera)
    if (same || closeUp || place || Math.abs(p.x)>.94 || Math.abs(p.y)>.9) frameView('building')
  }
  function sunlight(date,minutes) {
    lighting = [date,minutes]
    sky.color.copy(daylight)
    sky.groundColor.copy(reflected)
    if (place?.level) {
      // Constant oblique fill for section models, independent of solar time.
      sunlightOffset.set(-235,555,223)
      sun.position.copy(sunlightOffset).add(sun.target.position)
      sun.intensity = 1.58
      sky.intensity = 2.02
      sun.visible = true
      renderer.shadowMap.needsUpdate = true
      invalidate()
      return
    }
    const {direction,altitude} = sunAt(date,minutes)
    const night = nightAt(altitude,minutes)
    darkness = night.darkness
    lights.update(night)
    backdrop?.shade(darkness)
    sky.color.lerp(moon,darkness)
    sky.groundColor.lerp(shade,darkness)
    const h = altitude*rad
    sunlightOffset.set(direction[0]*Math.cos(h),Math.sin(h),direction[1]*Math.cos(h)).multiplyScalar(640)
    sun.position.copy(sunlightOffset).add(sun.target.position)
    const elevation = Math.max(0,Math.sin(h))
    sun.intensity = (highQuality ? 2.85 : 2.25)*Math.sqrt(elevation)
    sky.intensity = MathUtils.lerp(highQuality ? 1.08+.86*elevation : 1.1+.8*elevation,.24,darkness)
    sun.visible = altitude>0
    if (skylight) skylight.light.color.set('#e2efff').lerp(moon,darkness)
    skylight?.update()
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  function free() {
    clearHover()
    mode = 'free'
    transition = null
  }
  function zoomBy(ratio) {
    free()
    camera.zoom = clamp(camera.zoom*ratio,orbit.minZoom,orbit.maxZoom)
    camera.updateProjectionMatrix()
    invalidate()
  }
  function hit(x,y) {
    const objects = targets.get(place?.level ?? 'G')
    if (!objects) return
    pointer.set(x*2/width-1,1-y*2/height)
    ray.setFromCamera(pointer,camera)
    return ray.intersectObjects(objects,false)[0]
  }
  function buildingAt(e) {
    if (place?.level) return
    return hit(e.offsetX,e.offsetY)?.object.userData.building
  }
  function highlight(id,next) {
    if (next===facility && id===hover) return
    tint(false)
    facility = next
    hover = id
    tint(true)
    ui.tooltip.hidden = !next
    if (next) ui.tooltip.textContent = next.name
    canvas.style.cursor = id ? 'pointer' : ''
    if (!highQuality) invalidate()
    else if (!frame) refiner.retint()
  }
  function clearHover() {
    cancelAnimationFrame(hoverFrame)
    hoverFrame = null
    highlight()
  }
  function updateHover() {
    hoverFrame = null
    const [x,y] = mouse
    const result = hit(x,y)
    const plan = !result && !place?.level ? backdrop?.planAt(ray) : undefined
    highlight(result?.object.userData.building,result ? facilityAt(result) : plan)
    if (!facility) return
    const tip = ui.tooltip
    const left = x+14+tip.offsetWidth+8>width ? Math.max(8,x-tip.offsetWidth-14) : x+14
    const top = y+20+tip.offsetHeight+8>height ? y-tip.offsetHeight-12 : y+20
    tip.style.transform = 'translate('+left+'px,'+top+'px)'
  }
  orbit.addEventListener('change',invalidate)
  orbit.addEventListener('start',()=>{ transition = null })
  listen('wheel',free)
  listen('pointerdown',e=>{
    canvas.focus({preventScroll:true})
    down = e.button===0 && e.isPrimary ? [e.clientX,e.clientY] : null
    clearHover()
  })
  listen('pointermove',e=>{
    if (e.buttons) {
      if (!down || Math.hypot(e.clientX-down[0],e.clientY-down[1])>4) {
        down = null
        free()
      }
    } else if (e.pointerType==='mouse' && !transition && !keys.size) {
      mouse = [e.offsetX,e.offsetY]
      if (!hoverFrame) hoverFrame = requestAnimationFrame(updateHover)
    }
  })
  listen('pointerup',e=>{
    if (down && Math.hypot(e.clientX-down[0],e.clientY-down[1])<=4) {
      const id = buildingAt(e)
      if (id) ui.pick(id)
      else if (!place) ui.onLifts(false)
    }
    down = null
  })
  listen('pointerleave',clearHover)
  listen('blur',clearHover,window)
  listen('pointercancel',()=>{down=null;clearHover()})
  listen('dblclick',e=>{
    const id = buildingAt(e)
    if (id) {
      ui.pick(id)
      frameView('building')
    }
  })
  // Use physical keys so movement also works with a Korean keyboard layout.
  listen('keydown',e=>{
    if (hidden) return
    if (e.key==='Escape' && removeLifts && !e.defaultPrevented && !e.isComposing &&
      !e.target.closest?.('dialog,[role="menu"]')) return ui.onLifts(false)
    if (!moveKeys.includes(e.code) || e.repeat || e.defaultPrevented ||
      e.isComposing || e.ctrlKey || e.metaKey || e.altKey || !floors.has(place?.level ?? 'G')) return
    if (e.target.isContentEditable || e.target.closest?.('input,textarea,select,dialog,[role="menu"],[role="textbox"]')) return
    e.preventDefault()
    canvas.focus({preventScroll:true})
    free()
    keys.add(e.code)
    invalidate()
  },window)
  listen('keyup',e=>{
    if (!keys.has(e.code)) return
    // Preserve short taps even when keyup arrives before the next frame.
    if (!lastMove) moveSiteCamera(orbit,keys,1/60)
    keys.delete(e.code)
    if (!keys.size) lastMove = 0
    invalidate()
  },window)
  listen('blur',stopMoving)
  listen('blur',stopMoving,window)
  listen('visibilitychange',stopMoving,document)
  listen('keydown',e=>{
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const direction = {ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
    if (direction) {
      free()
      const [x,y] = direction
      if (e.shiftKey) orbit.pan(36*x,36*y)
      else {
        orbit.rotateLeft(.12*x)
        orbit.rotateUp(.12*y)
      }
      orbit.update()
    } else if (['+','='].includes(e.key)) zoomBy(siteStep)
    else if (e.key==='-') zoomBy(1/siteStep)
    else if (['Home','0'].includes(e.key)) frameView('all')
    else if (e.key==='Enter') frameView('building')
    else return
    e.preventDefault()
  })
  const observer = new ResizeObserver(refit)
  observer.observe(host)
  setWindow(ui.home)
  // A basement needs its drawing. If that is not there yet, the floor is built
  // later, once ui.onSheet has put up a loading sign.
  const level = place?.level ?? 'G'
  if (level==='G' || ui.plans[level]) loadFloor(level,ui.plans[level])
  focusDisplay(closeUp,place)
  if (mode==='free' && saved.id!==selected) mode = closeUp ? 'building' : 'all'
  refit()
  sunlight(...ui.light)
  if (saved?.picture) refiner.cover(saved.picture)
  prepare()

  function dispose() {
    const last = pose()
    clearHover()
    observer.disconnect()
    events.abort()
    orbit.dispose()
    cancelAnimationFrame(frame)
    refiner.dispose()
    const resources = new Set()
    scene.traverse(obj=>{
      if (obj.isInstancedMesh) obj.dispose()
      if (!obj.isMesh) return
      resources.add(obj.geometry)
      resources.add(obj.material)
      if (obj.material.map) resources.add(obj.material.map)
    })
    resources.forEach(r=>r.dispose())
    lights.dispose()
    sun.shadow.dispose()
    skylight?.dispose()
    renderer.dispose()
    // Browsers keep only a few contexts. Return this one right away.
    renderer.forceContextLoss()
    canvas.remove()
    return last
  }
  return {
    select, setLifts, sunlight, frameView, zoomBy, entrance, loadFloor,
    north() {
      free()
      setPose({...pose(),yaw:32*rad})
      invalidate()
    },
    // Both return the pose from which the next viewer goes on. leave() also
    // leaves the last picture in place of the canvas.
    dispose,
    leave() {
      const picture = refiner.take(present,width,height)
      return {...dispose(),picture}
    },
  }
}
