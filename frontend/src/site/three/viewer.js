import {
  Box3, DirectionalLight, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  OrthographicCamera, PCFShadowMap, PlaneGeometry, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { perimeter } from '../landscape.js'
import { sunAt } from '../siteMetrics.js'
import { toWorld } from './geometry.js'
import { grounds } from './grounds.js'
import { places } from './places.js'
import { facadeTexture, homeWindow, towerGeometry } from './towers.js'

const rad = Math.PI/180
const distance = 1350
const clamp = MathUtils.clamp

function sunSource() {
  const light = new DirectionalLight('#fff3dd',2)
  light.castShadow = true
  Object.assign(light.shadow.camera,{left:-405,right:405,bottom:-405,top:405,near:80,far:1200})
  light.shadow.mapSize.set(2048,2048)
  light.shadow.normalBias = .45
  light.shadow.bias = -.00015
  light.shadow.radius = 2
  return light
}

export function createSiteViewer(host, buildings, saved, ui) {
  const renderer = new WebGLRenderer({alpha:true,antialias:true})
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label','단지 3D · 드래그로 회전, 오른쪽 드래그로 이동, 휠로 확대')
  canvas.tabIndex = 0
  const scene = new Scene()
  const sky = new HemisphereLight('#edf6ff','#f3eee8',1.8)
  const sun = sunSource()
  const atlas = facadeTexture()
  scene.add(sky,sun,sun.target,grounds())
  const towers = new Map()
  const targets = []
  const marker = new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({color:'#ffb32e'}))
  scene.add(marker)
  const extent = perimeter.concat([[227,574]]).map(p=>{
    const [x,z] = toWorld(p)
    return new Vector3(x,0,z)
  })
  for (const building of buildings) {
    const {geometry,center,anchor} = towerGeometry(building.id)
    const mesh = new Mesh(geometry,new MeshLambertMaterial({map:atlas,vertexColors:true}))
    mesh.castShadow = mesh.receiveShadow = true
    mesh.name = building.id
    scene.add(mesh)
    targets.push(mesh)
    const label = host.querySelector('[data-building="'+building.id+'"]')
    towers.set(building.id,{mesh,anchor,center,label})
    const {min,max} = geometry.boundingBox
    for (const x of [min.x,max.x]) for (const z of [min.z,max.z]) extent.push(new Vector3(x,max.y,z))
  }
  host.prepend(canvas)
  const camera = new OrthographicCamera(-200,200,200,-200,1,3000)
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
  const listen = (name,fn)=>canvas.addEventListener(name,fn,{signal:events.signal})
  let selected = ui.home.buildingId, hover, down, frame, width, height
  let mode = saved?.mode ?? 'all', transition
  let closeUp = saved?.closeUp ?? false
  let place = places.find(p=>p.id===saved?.place)
  const look = new Vector3()
  const sunlightOffset = new Vector3()

  function invalidate() {
    if (!frame) frame = requestAnimationFrame(render)
  }
  function colors() {
    for (const [id,{mesh,label}] of towers) {
      const active = !place && id===selected
      mesh.material.color.set(active ? closeUp ? '#e3f0ff' : '#70baff' : id===hover ? '#ffe39b' : '#ffffff')
      mesh.material.emissive.set(active && !closeUp ? '#103963' : !active && id===hover ? '#382209' : '#000000')
      label.dataset.hover = id===hover
    }
    invalidate()
  }
  function setWindow(home) {
    const bay = homeWindow(home)
    marker.position.copy(bay.position)
    marker.scale.set(bay.width,2.15,1)
    marker.rotation.y = bay.normal[0]*Math.PI/2
    ui.pin.textContent = (home.floor*100+home.line)+'호'
  }
  function focusDisplay(focus,space) {
    closeUp = focus
    place = space
    ui.onPlace(place?.id ?? '')
    host.dataset.focused = focus
    marker.visible = focus
    for (const {mesh} of towers.values()) {
      mesh.material.colorWrite = mesh.material.depthWrite = true
    }
    // Reuse the shadow map but concentrate it at the plaza when inspecting
    // details. The light direction and tower shadows remain unchanged.
    const reach = place ? Math.max(49,place.w*.94) : 405
    const [x,z] = place ? toWorld(place.point) : [0,0]
    sun.target.position.set(x,0,z)
    sun.position.copy(sunlightOffset).add(sun.target.position)
    Object.assign(sun.shadow.camera,{left:-reach,right:reach,bottom:-reach,top:reach})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = place ? .039 : .45
    sun.shadow.bias = place ? -.000018 : -.00015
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
        placed.push([x,y-14])
      }
    }
    const ordered = [selected,...[...towers.keys()].filter(id=>id!==selected)]
    for (const id of ordered) {
      const {anchor,label} = towers.get(id)
      point.copy(anchor).project(camera)
      const x = Math.round((point.x+1)*width/2), y = Math.round((1-point.y)*height/2)
      const margin = compact ? 16 : 22
      const hidden = !!place || (closeUp && id!==selected) || x<margin || x>width-margin || y<29 || y>height+4 ||
        placed.some(([u,v])=>Math.abs(u-x)<margin*2 && Math.abs(v-y)<(compact ? 22 : 27))
      label.hidden = hidden
      if (!hidden) {
        label.style.transform = 'translate('+x+'px,'+y+'px) translate(-50%,-100%)'
        placed.push([x,y])
      }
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
  function render(now) {
    frame = 0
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
    // In close-up cut away foreground towers, keeping their cast shadows
    // and the unoccluded context behind the selected building.
    if ((closeUp || place) && mode==='free' && 400/camera.zoom>235) focusDisplay(false)
    if (place) {
      camera.getWorldDirection(look)
      for (const {mesh,center} of towers.values()) {
        const visible = (center.x-orbit.target.x)*look.x+(center.z-orbit.target.z)*look.z>1
        mesh.material.colorWrite = mesh.material.depthWrite = visible
      }
    } else if (closeUp) {
      camera.getWorldDirection(look)
      const depth = look.dot(towers.get(selected).center)
      for (const {mesh,center} of towers.values()) {
        const visible = look.dot(center)>=depth-1
        mesh.material.colorWrite = mesh.material.depthWrite = visible
      }
    }
    renderer.render(scene,camera)
    positionLabels()
  }

  function move(to,animate) {
    transition = null
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) setPose(to)
    else transition = {from:pose(),to,start:performance.now()}
    invalidate()
  }
  function frameView(next, animate=true) {
    mode = next
    const focus = next==='building', top = next==='top'
    const space = places.find(p=>p.id===next)
    focusDisplay(focus,space)
    if (space) {
      const [x,z] = toWorld(space.point)
      const zoom = Math.min(400*width/height/space.w,400/space.h)
      move({target:[x,space.y ?? 0,z],yaw:space.yaw*rad,polar:space.polar*rad,zoom},animate)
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
    const room = Math.max(.55,1-72/height)
    const zoom = Math.min(400*width/height*margin/size.x,400*Math.min(margin,room)/size.y)
    if (!focus) target.addScaledVector(new Vector3(0,1,0).applyQuaternion(fit.quaternion),10/(zoom*height/400))
    move({target:target.toArray(),yaw,polar,zoom},animate)
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return
    const first = !width
    width = host.clientWidth
    height = host.clientHeight
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio,Math.sqrt(3000000/(width*height))))
    renderer.setSize(width,height,false)
    camera.right = 200*width/height
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    if (mode!=='free') frameView(mode,false)
    else if (first) setPose(saved)
    invalidate()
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
    const p = towers.get(id).center.clone().project(camera)
    if (same || closeUp || place || Math.abs(p.x)>.94 || Math.abs(p.y)>.9) frameView('building')
  }
  function sunlight(date,minutes) {
    const {direction,altitude} = sunAt(date,minutes)
    const h = altitude*rad
    sunlightOffset.set(direction[0]*Math.cos(h),Math.sin(h),direction[1]*Math.cos(h)).multiplyScalar(640)
    sun.position.copy(sunlightOffset).add(sun.target.position)
    sun.intensity = 2.25*Math.sqrt(Math.max(0,Math.sin(h)))
    sky.intensity = 1.1+.8*Math.max(0,Math.sin(h))
    sun.visible = altitude>0
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  function free() {
    mode = 'free'
    transition = null
  }
  function zoomBy(ratio) {
    free()
    camera.zoom = clamp(camera.zoom*ratio,orbit.minZoom,orbit.maxZoom)
    camera.updateProjectionMatrix()
    invalidate()
  }
  function hit(e) {
    const rect = canvas.getBoundingClientRect()
    pointer.set((e.clientX-rect.left)*2/width-1,1-(e.clientY-rect.top)*2/height)
    ray.setFromCamera(pointer,camera)
    return ray.intersectObjects(targets,false).find(hit=>hit.object.material.colorWrite)?.object.name
  }
  function highlight(id) {
    if (id===hover) return
    hover = id
    canvas.style.cursor = id ? 'pointer' : ''
    colors()
  }
  orbit.addEventListener('change',invalidate)
  orbit.addEventListener('start',()=>{ transition = null })
  listen('wheel',free)
  listen('pointerdown',e=>{
    down = e.button===0 && e.isPrimary ? [e.clientX,e.clientY] : null
    highlight(null)
  })
  listen('pointermove',e=>{
    if (e.buttons) {
      if (!down || Math.hypot(e.clientX-down[0],e.clientY-down[1])>4) {
        down = null
        free()
      }
    } else if (e.pointerType==='mouse') highlight(hit(e))
  })
  listen('pointerup',e=>{
    if (down && Math.hypot(e.clientX-down[0],e.clientY-down[1])<=4) {
      const id = hit(e)
      if (id) ui.pick(id)
    }
    down = null
  })
  listen('pointerleave',()=>highlight(null))
  listen('pointercancel',()=>{down=null})
  listen('dblclick',e=>{
    const id = hit(e)
    if (id) {
      ui.pick(id)
      frameView('building')
    }
  })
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
    } else if (['+','='].includes(e.key)) zoomBy(1.25)
    else if (e.key==='-') zoomBy(.8)
    else if (['Home','0'].includes(e.key)) frameView('all')
    else if (e.key==='Enter') frameView('building')
    else return
    e.preventDefault()
  })
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  setWindow(ui.home)
  focusDisplay(closeUp,place)
  if (mode==='free' && saved.id!==selected) mode = closeUp ? 'building' : 'all'
  resize()
  return {
    select, sunlight, frameView, zoomBy,
    north() {
      free()
      setPose({...pose(),yaw:32*rad})
      invalidate()
    },
    dispose() {
      const last = pose()
      observer.disconnect()
      events.abort()
      orbit.dispose()
      cancelAnimationFrame(frame)
      const resources = new Set()
      scene.traverse(obj=>{
        if (obj.isInstancedMesh) obj.dispose()
        if (!obj.isMesh) return
        resources.add(obj.geometry)
        resources.add(obj.material)
        if (obj.material.map) resources.add(obj.material.map)
      })
      resources.forEach(r=>r.dispose())
      sun.shadow.dispose()
      renderer.dispose()
      canvas.remove()
      return last
    },
  }
}
