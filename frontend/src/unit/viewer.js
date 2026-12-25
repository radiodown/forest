import { unitStep, watchZoomLimit } from '../zoom.js'
import { usesPlanProfile, windowSeat } from './types.js'
import { ceilingHeightFor, isTray } from '../plan/ceilingLayout.js'
import { doorClosed } from '../plan/doors.js'
import {
  Color, NeutralToneMapping, OrthographicCamera, PerspectiveCamera, Plane, Raycaster, Scene, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { finishSheets } from './materials.js'
import { buildModel } from './model.js'
import { reflections } from './reflections.js'
import { createRefiner, shiftProjection } from '../render/refine.js'
import { powerView } from './powerPoints.js'
import { clearAt, move, raise, nearbyDoor, nearbySash, roomAt, planViews, kitchenView, upperCabinetView, trayView, handleViews,
  outlookView, screenViews, viewObstacles } from './movement.js'

const clamp = (n,a,b)=>Math.min(b,Math.max(a,n))
const deg = Math.PI/180
export const minFov=35, maxFov=105
const moveKeys=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE']
const detailView=name=>name.endsWith('우물천장') || name.endsWith('손잡이') || name.endsWith('문') || name==='주방 상부장'
const daylight = new Color('#e8f2f6')

export function createViewer(host, plan, ui, options, lastView, outlook) {
  const sheets = finishSheets(()=>{
    refiner.load()
    invalidate()
  })
  let model = buildModel(plan,sheets)
  const retired = []
  const scene = new Scene()
  scene.add(model.root)
  const renderer = new WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
  // Compress highlights by their brightest channel, so pale floors and
  // walls keep the hue of their finish sample next to the windows.
  renderer.toneMapping = NeutralToneMapping
  const panes = reflections(scene,renderer)
  const canvas = renderer.domElement
  canvas.tabIndex=0
  canvas.setAttribute('aria-label',plan.key+' 3D 세대 · WASD로 이동 · Q와 E로 시점 높이 조절 · 드래그로 회전 · 문과 내창 클릭으로 여닫기')
  host.appendChild(canvas)
  const outside = new OrthographicCamera(-1,1,1,-1,50,80000)
  const indoor = new PerspectiveCamera(63,1,28,Math.max(35000,plan.width*1.2))
  indoor.rotation.order='YXZ'
  const orbit = new OrbitControls(outside,canvas)
  orbit.minPolarAngle = 0
  orbit.maxPolarAngle = 82*deg
  orbit.minZoom=.45
  orbit.maxZoom=7
  orbit.rotateSpeed=.82
  orbit.screenSpacePanning=true

  const tower=plan.key==='84B'
  const shell=usesPlanProfile(plan.key)
  function cameras() {
    ui.sockets?.(model.sockets)
    for (const door of model.doors) door.isOpen=!doorClosed(door.rooms,door.at.join(),options.toggledDoors)
    model.show({inside:true,...options})
    const obstacles=viewObstacles(model)
    const rooms=planViews(plan,obstacles)
    for (const tray of plan.installation.ceiling.filter(isTray))
      rooms[tray.room+' 우물천장']=trayView(plan,tray,obstacles,rooms['거실'])
    const feature=kitchenView(plan)
    if (feature) rooms[feature.name]=feature.pose
    const cabinets=upperCabinetView(plan)
    if (cabinets) rooms['주방 상부장']=cabinets
    const details={...screenViews(plan,model.doors,obstacles),...handleViews(plan,model.windows,obstacles)}
    ui.detailViews?.(Object.keys(details))
    const seat=outlookView(plan,model.windows,obstacles)
    if (seat) rooms[windowSeat]=seat
    return {...rooms,...details}
  }
  let poses=cameras()
  const initialRoom = poses[lastView.room] ? lastView.room : '거실'
  const sign = plan.mirrored ? -1 : 1
  const flip = x => plan.mirrored ? plan.width-x : x
  const world = (x,y,z) => new Vector3(flip(x),y,z)
  const eye = {x:0,z:0,y:0,yaw:0,pitch:0}
  const keys = new Set()
  const axis = (a,b)=>Number(keys.has(a))-Number(keys.has(b))
  const stick = {x:0,z:0}
  let inside=false, focus=initialRoom, nearby=null, socket=null, closeUp=false
  let width=1, height=1, sharpness=1, frame=0, previous=0
  let overviewWidth=17100, overviewHeight=tower?17000:11700
  const events = new AbortController()
  const listen = (el,type,handler) => el.addEventListener(type,handler,{signal:events.signal})
  const resetInput = () => { keys.clear(); stick.x=stick.z=0 }
  const refiner = createRefiner(renderer,{
    sample(x,y) {
      const camera=inside?indoor:outside
      shiftProjection(camera,x,y,canvas.width,canvas.height)
      panes?.update(model,inside && indoor,eye,!!picture)
      renderer.render(scene,camera)
      camera.updateProjectionMatrix()
    },
    resolution(scale) {
      if (scale===sharpness) return false
      sharpness=scale
      resizeBuffer()
      return true
    },
  })
  const invalidate = () => {
    refiner.interrupt()
    if (!frame) frame=requestAnimationFrame(draw)
  }

  // What the windows look onto. The site model is only loaded on the first
  // step inside. Until then, or if that fails, the outer panes keep their
  // paint. The picture belongs to the place that it was drawn from, so draw
  // it again wherever the visitor comes to rest, and on the way there if
  // this device is quick enough.
  let scenery=null, picture=null, standpoint=null, drawing=false, swift=false
  let sceneryAsked=false, disposed=false
  const near=60, stride=700
  async function openWindows() {
    if (!outlook || sceneryAsked && canvas.dataset.scenery!=='failed') return
    sceneryAsked=true
    canvas.dataset.scenery='loading'
    ui.scenery?.('loading')
    try {
      if (!scenery) {
        const {openScenery}=await import('../site/three/scenery.js')
        const coarse=matchMedia('(pointer: coarse)').matches || width*window.devicePixelRatio<900
        scenery=await openScenery(renderer,outlook.home,{...outlook.light,plan,
          size:Math.min(renderer.capabilities.maxCubemapSize,coarse?1024:1536),cancelled:()=>disposed})
        if (!scenery) return
      }
      if (!await lookOut(0)) return
      scene.add(scenery.building)
      indoor.far=200000
      indoor.updateProjectionMatrix()
      ui.scenery?.('ready')
    } catch (error) {
      if (disposed) return
      console.error(error)
      canvas.dataset.scenery='failed'
      ui.scenery?.('failed')
    }
  }
  const strayed=()=>standpoint ? standpoint.distanceTo(world(eye.x,eye.y,eye.z)) : Infinity
  async function lookOut(slack) {
    if (!scenery || drawing || strayed()<=slack) return
    const from=world(eye.x,eye.y,eye.z), began=performance.now()
    drawing=true
    canvas.dataset.scenery='loading'
    try {
      const drawn=await scenery.draw(from)
      if (!drawn) return
      picture=drawn
      standpoint=from
      swift=performance.now()-began<250
    } finally { drawing=false }
    if (strayed()<=near) canvas.dataset.scenery='ready'
    refiner.load()
    invalidate()
    return true
  }

  // A manual vertical angle applies to every indoor view until automatic framing resumes.
  let manualFov=lastView.fov
  function autoFov(room) {
    const aspect=indoor.aspect
    const normal=clamp(99-18*aspect,57,91)
    // Fit the entrance track from the opposite side of a narrow hallway.
    function entryFov([x,z,tx,tz,,,trackLength]) {
      const height=Math.max(ceilingHeightFor(plan),trackLength/aspect)
      return Math.max(96,2*Math.atan(height*.54/Math.hypot(tx-x,tz-z))/deg)
    }
    // Keep both sides of the sink window in view on portrait screens.
    return room.endsWith('우물천장')?Math.max(65,2*Math.atan(1.15/aspect)/deg):
      room==='주방 상부장'?Math.max(normal,2*Math.atan(.96/aspect)/deg):
      room.endsWith('중문')?entryFov(poses[room]):
      room.endsWith('유리문')?Math.max(73,2*Math.atan(.8/aspect)/deg):
      room.endsWith('손잡이')?Math.max(55,2*Math.atan(.72/aspect)/deg):
      room.startsWith('욕실')?clamp(107-14*aspect,76,92):normal
  }
  function indoorProjection() {
    indoor.fov=clamp(manualFov ?? autoFov(focus),minFov,maxFov)
    indoor.updateProjectionMatrix()
    ui.projection(indoor.fov,indoor.aspect,manualFov)
  }
  function setFov(value) {
    manualFov=value==null ? null : clamp(Math.round(value),minFov,maxFov)
    indoorProjection()
    invalidate()
  }
  function resizeBuffer() {
    const ratio = Math.min(window.devicePixelRatio,2,Math.sqrt(2600000/(width*height)))
    renderer.setPixelRatio(ratio*sharpness)
    renderer.setSize(width,height,false)
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight) {
      resetInput()
      return
    }
    width = host.clientWidth
    height = host.clientHeight
    const aspect = width/height
    resizeBuffer()
    const vertical = Math.max(overviewHeight*height/Math.max(height-155,height*.68),overviewWidth/aspect)
    outside.left = -vertical*aspect/2
    outside.right = -outside.left
    outside.top = vertical/2
    outside.bottom = -vertical/2
    outside.updateProjectionMatrix()
    indoor.aspect = aspect
    indoorProjection()
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  orbit.addEventListener('change',invalidate)

  function applyLayers() {
    model.show({inside,...options})
    if (socket && (!options.inspectPower || !model.sockets.includes(socket))) socket=null
    if (socket) aimAt(socket)
    // Enabling the furniture while standing in an empty footprint.
    if (inside && !clearAt(eye.x,eye.z,model.obstacles)) place(focus)
    invalidate()
  }
  function configure(next,nextPlan=plan) {
    // A door click already updated the current model. Restore the shared state on rebuild.
    const changed=nextPlan!==plan || next.layout!==options.layout || next.cutaway!==options.cutaway
    options=next
    if (!changed) return
    if (nextPlan!==plan) {
      // Options change interior geometry only. Preserve the renderer,
      // orbit, zoom, and the current eye if it is still in a clear spot.
      const replacement=buildModel(nextPlan,sheets)
      refiner.load()
      const previousRoom=inside && roomAt(plan,eye.x,eye.z)
      scene.remove(model.root)
      // Keep the shader alive until the replacement has been drawn with it.
      retired.push(model)
      plan=nextPlan
      model=replacement
      scene.add(model.root)
      poses=cameras()
      nearby=null
      if (inside) {
        const current=roomAt(plan,eye.x,eye.z)
        if (current && (current!==previousRoom || !poses[focus])) {
          focus=current
          indoorProjection()
        }
      }
      if (!poses[focus]) {
        focus=focus.startsWith('주방 ')?'주방':'거실'
        indoorProjection()
      } else if (inside && (focus.endsWith('손잡이') || focus.endsWith('문'))) place(focus)
    }
    applyLayers()
  }
  function place(name) {
    closeUp=false
    const [x,z,tx,tz,y=1490,ty] = poses[name]
    Object.assign(eye,{x,z,y,yaw:Math.atan2(tx-x,z-tz),
      pitch:ty?Math.atan2(ty-y,Math.hypot(tx-x,tz-z)):
        name.startsWith('욕실')?-.17:name.startsWith('침실')?-.21:-.095})
    focus=name
  }
  function showRoom(name,focusCanvas=true) {
    if (!poses[name]) return
    socket=null
    resetInput()
    place(name)
    indoorProjection()
    if (!inside) {
      inside=true
      orbit.enabled=false
      applyLayers()
    }
    // Remember the selected room even if the floor or expansion changes
    // before the next animation frame has drawn the new camera.
    ui.status(inside,focus,null)
    if (focusCanvas) canvas.focus({preventScroll:true})
    invalidate()
  }
  function aimAt(point) {
    const pose=powerView(plan,point,model.obstacles)
    if (pose) Object.assign(eye,pose)
    else {
      place(point.room)
      eye.yaw=Math.atan2(point.x-eye.x,eye.z-point.z)
      eye.pitch=Math.atan2(point.elevation-eye.y,Math.hypot(point.x-eye.x,point.z-eye.z))
    }
    closeUp=true
    // Some outlets are intentionally behind installed cabinets. Check
    // the selected sight line only, never on every frame while walking.
    const origin=world(eye.x,eye.y,eye.z)
    const direction=world(point.x,point.elevation,point.z).sub(origin).normalize()
    model.root.updateMatrixWorld()
    const hit=new Raycaster(origin,direction).intersectObjects(model.root.children.filter(m=>m.visible),false)[0]
    ui.covered?.(!!hit?.object.name && !hit.object.name.startsWith('electrical/'))
  }
  function showSocket(point) {
    if (!model.sockets.includes(point)) return
    showRoom(point.room,false)
    socket=point
    aimAt(point)
    ui.status(true,focus,null,socket)
  }
  function overview(top=false) {
    socket=null
    inside=false
    ui.status(inside,focus,null)
    resetInput()
    orbit.enabled=true
    outside.zoom=1
    orbit.target.set(plan.width/2,500,top||tower||shell ? plan.height/2 : 5340)
    const offset = top ? new Vector3(0,21500,.1)
      : !tower ? new Vector3(3950,21500,11600)
      : width/height<.85 ? new Vector3(1100,23500,10800) : new Vector3(6500,21400,12500)
    if (shell) {
      const right=new Vector3(offset.z,0,-offset.x).normalize()
      const up=new Vector3().crossVectors(offset,right).normalize()
      function fit(axis) {
        const values=plan.frame.points.flatMap(([x,z])=>[0,ceilingHeightFor(plan)].map(y=>
          axis.dot(world(x,y,z))))
        const low=Math.min(...values), high=Math.max(...values)
        orbit.target.addScaledVector(axis,(high+low)/2-orbit.target.dot(axis))
        return high-low+1700
      }
      overviewWidth=fit(right)
      overviewHeight=fit(up)
      offset.setLength(Math.max(offset.length(),plan.width*.72))
    } else if (tower) {
      // Center the asymmetric footprint as seen by this camera. Leave room
      // for the labels beside the outside corners on narrow displays.
      const right=new Vector3(offset.z,0,-offset.x).normalize()
      const edges=plan.frame.points.map(([x,z])=>right.dot(world(x,0,z)))
      const left=Math.min(...edges), end=Math.max(...edges)
      overviewWidth=end-left+1900
      orbit.target.addScaledVector(right,(left+end)/2-orbit.target.dot(right))
    }
    outside.position.copy(orbit.target).add(offset)
    resize()
    orbit.update()
    applyLayers()
  }
  function reset() {
    if (inside) {
      manualFov=null
      showRoom(focus)
    } else overview()
  }
  function zoom(factor) {
    if (inside) return setFov(indoor.fov/factor)
    outside.zoom=clamp(outside.zoom*factor,orbit.minZoom,orbit.maxZoom)
    outside.updateProjectionMatrix()
    invalidate()
  }

  function walk(dx,forward) {
    if (!dx && !forward) return
    // Leave outlet level when the visitor starts walking again.
    if (closeUp) {
      eye.y=poses[focus][4]??1490
      eye.pitch=-.15
      closeUp=false
    }
    const c=Math.cos(eye.yaw),s=Math.sin(eye.yaw)
    move(eye,c*dx*sign+s*forward,s*dx*sign-c*forward,model.obstacles,plan.frame.points)
    const current=roomAt(plan,eye.x,eye.z)
    if (poses[current] && current!==focus) {
      const leavingDetail=detailView(focus)
      focus=current
      if (leavingDetail) indoorProjection()
    }
  }
  function usePanel(panel=nearby) {
    if (panel) {
      if (panel.opening) model.toggleSash(panel)
      else if (model.toggleDoor(panel,inside ? eye : null)) ui.toggleDoor(panel.at.join())
      else ui.blocked()
      invalidate()
    }
    canvas.focus({preventScroll:true})
  }
  function moveCamera(elapsed) {
    const dx = axis('KeyD','KeyA')+stick.x
    const forward = axis('KeyW','KeyS')+axis('ArrowUp','ArrowDown')+stick.z
    const turn = axis('ArrowRight','ArrowLeft')
    const rise = axis('KeyE','KeyQ')
    if (!dx && !forward && !turn && !rise) return
    const step=elapsed/Math.max(1,Math.hypot(dx,forward))
    if (inside) {
      socket=null
      eye.yaw+=sign*turn*elapsed*1.9
      if (rise) {
        raise(eye,rise*elapsed*1000)
        // Keep the chosen height when walking away from an outlet.
        closeUp=false
      }
      walk(dx*step*2050,forward*step*2050)
    } else {
      // OrbitControls takes drag deltas in pixels, even after rotating or zooming.
      const pixels=step*Math.min(width,height)*.6
      // Lift the point that a drag turns around together with the camera.
      const lift=rise*elapsed*Math.min(width,height)*.6*(outside.top-outside.bottom)/(outside.zoom*height)
      orbit.target.y+=lift
      outside.position.y+=lift
      orbit.pan(-dx*pixels,forward*pixels)
    }
    invalidate()
  }
  const updateZoomLimit = watchZoomLimit(outside, orbit, ui.zoomLimit)
  function draw(now) {
    updateZoomLimit()
    frame=0
    const elapsed=previous ? Math.min(.085,(now-previous)/1000) : 1/60
    previous=now
    refiner.begin(now)
    moveCamera(elapsed)
    sheets.uniforms.seeThrough.value=inside && !!picture
    model.lookThrough(inside && !!picture)
    if (scenery) scenery.building.visible=inside
    if (inside) {
      scene.background=picture ?? daylight
      indoor.position.copy(world(eye.x,eye.y,eye.z))
      indoor.rotation.set(eye.pitch,-eye.yaw*sign,0,'YXZ')
      nearby=nearbySash(model.sashes,eye,roomAt(plan,eye.x,eye.z))
      if (!nearby && !focus.endsWith('손잡이')) nearby=nearbyDoor(model.doors,eye,focus)
      ui.marker(eye.x,eye.z,eye.yaw)
    } else {
      nearby=null
      scene.background=null
    }
    panes?.update(model,inside && indoor,eye,!!picture)
    renderer.render(scene,inside?indoor:outside)
    for (const old of retired.splice(0)) old.dispose()
    if (!inside) {
      const project=(x,z,y) => {
        const v = world(x,y??(options.cutaway?800:1650),z).project(outside)
        return [(v.x+1)*width/2,(1-v.y)*height/2]
      }
      ui.labels(project, outside.zoom)
    }
    ui.status(inside,focus,nearby?.isOpen,socket,!!nearby?.opening)
    if (inside && !sceneryAsked) openWindows()
    else if (inside && picture)
      lookOut(!keys.size && !stick.x && !stick.z ? near : swift ? stride : Infinity).catch(console.error)
    // A picture that is about to change is not worth refining.
    if (!drawing) refiner.end(now)
  }

  let drag=null
  const raycaster=new Raycaster()
  function pointerRay(event) {
    const rect=canvas.getBoundingClientRect()
    const camera=inside?indoor:outside
    raycaster.setFromCamera({
      x:2*(event.clientX-rect.left)/rect.width-1,
      y:1-2*(event.clientY-rect.top)/rect.height,
    },camera)
    return raycaster
  }
  function click(event) {
    const ray=pointerRay(event)
    const panel=model.pickPanel(ray)
    if (panel) return usePanel(panel)
    if (inside) return
    const hit=ray.ray.intersectPlane(new Plane(new Vector3(0,1,0),0),new Vector3())
    if (hit) {
      showRoom(roomAt(plan,flip(hit.x),hit.z))
    }
  }
  listen(canvas,'pointerdown',event=>{
    canvas.focus({preventScroll:true})
    canvas.style.cursor=''
    if (!event.isPrimary || event.button!==0) {drag=null; return}
    drag={x:event.clientX,z:event.clientY,id:event.pointerId,distance:0}
    if (inside) canvas.setPointerCapture(event.pointerId)
  })
  listen(canvas,'pointermove',event=>{
    if (!drag && !event.buttons && event.pointerType==='mouse') {
      canvas.style.cursor=model.pickPanel(pointerRay(event))?'pointer':''
      return
    }
    if (event.pointerId!==drag?.id) return
    const dx=event.clientX-drag.x, dy=event.clientY-drag.z
    drag.x=event.clientX
    drag.z=event.clientY
    drag.distance+=Math.hypot(dx,dy)
    if (!inside) return
    socket=null
    const scale=indoor.fov*deg/height*1.45
    eye.yaw+=dx*scale*sign
    eye.pitch=clamp(eye.pitch-dy*scale,-1.4,1.4)
    invalidate()
  })
  listen(canvas,'pointerup',event=>{
    if (event.pointerId!==drag?.id) return
    if (drag.distance<5) click(event)
    drag=null
  })
  listen(canvas,'pointercancel',()=>{drag=null})
  listen(canvas,'wheel',event=>{
    if (inside) {
      event.preventDefault()
      zoom(event.deltaY<0?1.08:1/1.08)
    }
  })
  listen(window,'keydown',event=>{
    if (!host.clientWidth || event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey) return
    const {code,target}=event
    const moving=moveKeys.includes(code)
    // The render loop handles held keys. Ignore repeats after losing focus.
    if (moving && event.repeat) return
    if (target!==canvas) {
      if (!moving || target.isContentEditable || target.closest?.('input:not([type="range"]),textarea,select,dialog,[role="menu"]')) return
      canvas.focus({preventScroll:true})
    }
    if (code==='Home') reset()
    else if (code==='Equal'||code==='NumpadAdd') zoom(unitStep)
    else if (code==='Minus'||code==='NumpadSubtract') zoom(1/unitStep)
    else if (inside && code==='Escape') overview()
    else if (inside && code==='KeyF' && !event.repeat) usePanel()
    else if (moving || (inside && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))) {
      if (!keys.size && !stick.x && !stick.z) previous=0
      keys.add(code)
      invalidate()
    } else return
    event.preventDefault()
  })
  listen(window,'keyup',event=>{
    if (!keys.has(event.code)) return
    // A short tap can finish before the first animation frame.
    if (!previous) moveCamera(1/60)
    keys.delete(event.code)
    invalidate()
  })
  listen(canvas,'blur',resetInput)
  listen(window,'blur',resetInput)
  listen(document,'visibilitychange',resetInput)
  listen(canvas,'webglcontextlost',ui.failed)
  resize()
  // Retain the selected room on a change of floor, hand or expansion.
  if (lastView.inside) showRoom(initialRoom,false)
  else overview()
  return {
    overview,showRoom,showSocket,zoom,setFov,reset,usePanel,
    configure,openWindows,
    steer(x,z) { stick.x=x; stick.z=z; invalidate() },
    dispose() {
      disposed=true
      scenery?.dispose()
      events.abort()
      observer.disconnect()
      orbit.dispose()
      cancelAnimationFrame(frame)
      refiner.dispose()
      panes?.dispose()
      for (const old of [...retired,model]) old.dispose()
      sheets.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
