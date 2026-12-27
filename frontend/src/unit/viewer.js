import { unitStep, watchZoomLimit } from '../zoom.js'
import { usesPlanProfile, windowSeat } from './types.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { doorClosed } from '../plan/doors.js'
import {
  Color, NeutralToneMapping, OrthographicCamera, PerspectiveCamera, Plane, Raycaster, Scene, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { finishSheets } from './materials.js'
import { buildModel } from './model.js'
import { reflections } from './reflections.js'
import { createRefiner, shiftProjection } from '../render/refine.js'
import { requestShaders, shadersReady } from '../render/shaders.js'
import { applianceView } from './applianceViews.js'
import { powerView } from './powerPoints.js'
import { homeSun } from '../site/siteMetrics.js'
import { sunPools, sunShadow, sunVector } from './sunlight.js'
import { clearAt, move, raise, nearbyDoor, nearbySash, roomAt, planViews, kitchenView, outlookView, viewObstacles } from './movement.js'

const clamp = (n,a,b)=>Math.min(b,Math.max(a,n))
const deg = Math.PI/180
export const minFov=35, maxFov=105
const moveKeys=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE']
const daylight = new Color('#e8f2f6')

export function createViewer(host, plan, ui, options, lastView, home) {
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
  const panes = reflections(scene,renderer,sheets.uniforms)
  const canvas = renderer.domElement
  canvas.dataset.quality=options.highQuality?'high':'standard'
  let altitude, beam, pools, shadow=null
  function dropShadow() {
    shadow?.dispose()
    shadow=null
  }
  function setLight({date,minutes}) {
    const sun=homeSun(home,date,minutes)
    altitude=sun.altitude
    beam=sunVector(sun)
    pools=()=>sunPools(plan,beam)
    dropShadow()
  }
  setLight(options.light)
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
  // Doors open and close in the plan as well. Returns whether any has moved.
  function setDoors() {
    let moved=false
    for (const door of model.doors) {
      const isOpen=!doorClosed(door.rooms,door.at.join(),options.toggledDoors)
      moved||=door.isOpen!==isOpen
      door.isOpen=isOpen
    }
    return moved
  }
  function cameras() {
    ui.sockets?.(model.sockets)
    setDoors()
    model.show({inside:true,...options})
    const obstacles=viewObstacles(model)
    const rooms=planViews(plan,obstacles)
    const feature=kitchenView(plan)
    if (feature && rooms[feature.name]) rooms[feature.name]=feature.pose
    const seat=outlookView(plan,model.windows,obstacles)
    if (seat) rooms[windowSeat]=seat
    return rooms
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
    count:()=>options.highQuality?16:12,
    sample(x,y,i) {
      const camera=inside?indoor:outside
      mirrorFloor(i)
      shiftProjection(camera,x,y,canvas.width,canvas.height)
      panes?.update(model,inside && indoor,eye,sheets.uniforms.seeThrough.value,options.highQuality)
      renderer.render(scene,camera)
      camera.updateProjectionMatrix()
    },
    resolution(scale) {
      if (scale===sharpness) return false
      sharpness=scale
      resizeBuffer()
      return true
    },
    look:()=>inside && ['ready','off'].find(status=>status===canvas.dataset.scenery),
    complete:()=>!inside || canvas.dataset.scenery!=='loading',
  })
  let hidden=false, ready=false
  function redraw() {
    refiner.interrupt()
    if (ready && !hidden && !frame) frame=requestAnimationFrame(draw)
  }
  const invalidate = () => {
    refiner.forget()
    redraw()
  }
  const light = () => model.lighting(options.highQuality,inside,altitude,pools)
  // Compile whatever is new in the scene, and keep the last picture until then.
  async function prepare() {
    ready=false
    refiner.forget()
    refiner.suspend()
    refiner.load()
    cancelAnimationFrame(frame)
    frame=0
    light()
    requestShaders(renderer,scene,outside)
    if (inside) panes?.prepare()
    if (!await shadersReady(renderer)) return
    ready=true
    if (!hidden) draw(performance.now())
    ui.ready()
    // From above, the visitor can enter a room at any time.
    if (!inside) panes?.prepare()
  }

  // Keep the last complete picture while the scenery is hidden. Turning it
  // back on at the same spot needs neither a new site model nor a redraw.
  let scenery=null, standpoint=null, pending=false, swift=false, disposed=false
  const near=60, stride=700
  let sceneryVersion=0
  function sceneryStatus(status) {
    if (canvas.dataset.scenery===status) return
    canvas.dataset.scenery=status
    ui.scenery?.(status==='off'?null:status)
  }
  async function openWindows() {
    const version=sceneryVersion
    const cancelled=()=>disposed || hidden || !options.showScenery || version!==sceneryVersion
    if (pending || cancelled()) return
    pending=true
    sceneryStatus('loading')
    try {
      if (!scenery) {
        const {openScenery}=await import('../site/three/scenery.js')
        if (cancelled()) return
        const coarse=matchMedia('(pointer: coarse)').matches || width*window.devicePixelRatio<900
        const highQuality=options.highQuality
        const size=coarse?1024:1536
        const next=await openScenery(renderer,home,{...options.light,plan,highQuality,
          size:Math.min(renderer.capabilities.maxCubemapSize,size),cancelled})
        if (!next) return
        if (cancelled()) return next.dispose()
        scenery=next
      }
      const from=indoor.position.clone(), began=performance.now()
      if (!await scenery.draw(from) || cancelled()) return
      if (!standpoint) {
        scene.add(scenery.building,scenery.backdrop)
        indoor.far=200000
        indoor.updateProjectionMatrix()
      }
      // The first picture uploads the whole site. It says nothing about the pace.
      swift=!standpoint || performance.now()-began<250
      standpoint=from
      refiner.load()
    } catch (error) {
      if (cancelled()) return
      console.error(error)
      sceneryStatus('failed')
    } finally {
      pending=false
      if (!disposed) invalidate()
    }
  }
  function updateScenery() {
    if (!options.showScenery) return sceneryStatus('off')
    if (pending) return sceneryStatus('loading')
    if (canvas.dataset.scenery==='failed') return
    // Redraw at rest, and also while walking if the last draw was fast.
    const slack=!keys.size && !stick.x && !stick.z ? near : swift ? (options.highQuality?1100:stride) : Infinity
    if (!standpoint || standpoint.distanceTo(indoor.position)>slack) openWindows()
    else sceneryStatus('ready')
  }

  // Nothing else has changed since the last picture with or without the
  // scenery was finished, so switching back to it costs no drawing at all.
  function toggleScenery() {
    const status=options.showScenery?'ready':'off'
    if (hidden || !refiner.recall(status)) return redraw()
    cancelAnimationFrame(frame)
    frame=0
    sceneryStatus(status)
  }

  // A manual vertical angle applies to every indoor view until automatic framing resumes.
  let manualFov=lastView.fov, detailFov
  function autoFov(room) {
    const aspect=indoor.aspect
    if (detailFov) return clamp(50/aspect,detailFov,101)
    if (options.highQuality && (room==='거실' || room==='주방' || room.startsWith('침실')))
      return clamp(95-19*aspect,54,89)
    return room.startsWith('욕실')?clamp(107-14*aspect,76,92):clamp(99-18*aspect,57,91)
  }
  function indoorProjection() {
    indoor.fov=clamp(manualFov ?? autoFov(focus),minFov,maxFov)
    indoor.updateProjectionMatrix()
    if (socket && model.sockets.includes(socket)) frameSocket(socket)
    ui.projection(indoor.fov,indoor.aspect,manualFov)
  }
  function setFov(value) {
    const fov=value==null ? null : clamp(Math.round(value),minFov,maxFov)
    if (fov===manualFov) return
    manualFov=fov
    indoorProjection()
    invalidate()
  }
  function resizeBuffer() {
    const ratio = Math.min(window.devicePixelRatio,2,Math.sqrt(2600000/(width*height)))*sharpness
    // Setting the size clears the picture, even if it stays the same.
    if (canvas.width===Math.floor(width*ratio) && canvas.height===Math.floor(height*ratio)) return
    renderer.setDrawingBufferSize(width,height,ratio)
  }
  // The view stays loaded behind another tab. Give back everything that it
  // only draws into, more than a third of its graphics memory.
  function hide() {
    hidden=true
    resetInput()
    cancelAnimationFrame(frame)
    frame=0
    refiner.pause()
    renderer.setDrawingBufferSize(1,1,1)
    panes?.release()
    decor?.release()
    scenery?.release()
    dropShadow()
    // Without another frame, all this would still wait to be carried out.
    renderer.getContext().flush()
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return hide()
    hidden=false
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
  // Follow the size of the view, which is nothing at all behind another tab.
  // Setting the size clears the canvas, so draw before the browser shows it.
  function refit() {
    const resized=host.clientWidth!==width || host.clientHeight!==height
    // The first report only repeats the size that is already in use.
    if (!resized && !hidden) return
    if (resized) resize()
    if (resized && hidden) return
    present()
  }
  function present() {
    hidden=false
    resizeBuffer()
    if (!ready || refiner.recall()) return
    cancelAnimationFrame(frame)
    draw(performance.now())
  }
  const observer = new ResizeObserver(refit)
  observer.observe(host)
  orbit.addEventListener('change',invalidate)

  function applyLayers() {
    model.show({inside,...options})
    if (socket && (!options.inspectPower || !model.sockets.includes(socket))) socket=null
    if (socket) aimAt(socket)
    // Enabling the furniture while standing in an empty footprint.
    if (inside && !clearAt(eye.x,eye.z,model.obstacles)) {
      place(focus)
      indoorProjection()
    }
    invalidate()
  }
  function configure(next,nextPlan=plan) {
    const rebuilt=nextPlan!==plan
    const layersChanged=rebuilt || next.layout!==options.layout || next.cutaway!==options.cutaway
    const lightChanged=next.light!==options.light
    const lookChanged=lightChanged || next.highQuality!==options.highQuality
    const sceneryChanged=next.showScenery!==options.showScenery
    options=next
    if (sceneryChanged) toggleScenery()
    if (lightChanged) setLight(options.light)
    if (lookChanged) {
      canvas.dataset.quality=options.highQuality?'high':'standard'
      // The cube depends on the light and the quality, and so does the nearby
      // planting. Retain the indoor model, open doors, orbit and eye while
      // replacing only these.
      sceneryVersion++
      if (scenery) {
        scene.remove(scenery.building,scenery.backdrop)
        scenery.dispose()
        scenery=null
        standpoint=null
      }
      sceneryStatus(options.showScenery && inside?'loading':'off')
      indoorProjection()
    }
    if (rebuilt) {
      // Options change interior geometry only. Preserve the renderer,
      // orbit, zoom, and the current eye if it is still in a clear spot.
      const replacement=buildModel(nextPlan,sheets)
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
        focus='거실'
        indoorProjection()
      }
    }
    // A door click has already moved the door itself.
    if (setDoors() || layersChanged) applyLayers()
    furnish()
    if (rebuilt || lookChanged) prepare()
  }
  function place(name,pose=poses[name]) {
    detailFov=pose[6]
    closeUp=!!detailFov
    const [x,z,tx,tz,y=1490,ty] = pose
    Object.assign(eye,{x,z,y,yaw:Math.atan2(tx-x,z-tz),
      pitch:ty?Math.atan2(ty-y,Math.hypot(tx-x,tz-z)):
        name.startsWith('욕실')?-.17:name.startsWith('침실')?-.21:-.095})
    focus=name
  }
  // Furniture can be put where the visitor stands, or where a viewpoint is.
  function stepAside() {
    if (clearAt(eye.x,eye.z,model.obstacles)) return
    const room=roomAt(plan,eye.x,eye.z)
    for (let r=100;r<=3000;r+=100) for (let i=0;i<24;i++) {
      const x=eye.x+r*Math.cos(i*Math.PI/12), z=eye.z+r*Math.sin(i*Math.PI/12)
      if (roomAt(plan,x,z)===room && clearAt(x,z,model.obstacles)) return void Object.assign(eye,{x,z})
    }
  }
  function showRoom(name,focusCanvas=true,pose) {
    if (!poses[name]) return
    socket=null
    resetInput()
    place(name,pose)
    if (decor) stepAside()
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
  // Only a selected outlet needs to be framed above or beside the panel.
  // Recompute the angles from its position when zooming or rotating the phone.
  function frameSocket(point) {
    const [x,y]=ui.socketTarget() ?? [width/2,height/2]
    const scale=2*Math.tan(indoor.fov*deg/2)/height
    const dx=point.x-eye.x, dz=eye.z-point.z
    eye.yaw=Math.atan2(dx,dz)+sign*Math.atan((width/2-x)*scale)
    eye.pitch=Math.atan2(point.elevation-eye.y,Math.hypot(dx,dz))+Math.atan((y-height/2)*scale)
  }
  function aimAt(point) {
    const pose=powerView(plan,point,model.obstacles)
    if (pose) Object.assign(eye,pose)
    else place(point.room)
    closeUp=true
    frameSocket(point)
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
    // Restore normal walking height and angle after a close-up.
    if (detailFov) {
      detailFov=undefined
      indoorProjection()
    }
    if (closeUp) {
      eye.y=poses[focus][4]??1490
      eye.pitch=-.15
      closeUp=false
    }
    const c=Math.cos(eye.yaw),s=Math.sin(eye.yaw)
    move(eye,c*dx*sign+s*forward,s*dx*sign-c*forward,model.obstacles,plan.frame.points)
    const current=roomAt(plan,eye.x,eye.z)
    if (poses[current]) focus=current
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
  function mirrorFloor(sample=0) {
    scenery?.brighten(true)
    panes?.floor(inside && options.highQuality && indoor,sample)
    scenery?.brighten(false)
  }
  // Sunshine through the windows, in the high-quality mode only.
  function illuminate() {
    const {sunColor,sunDirection}=sheets.uniforms
    if (!beam || !inside || !options.highQuality) {
      sunColor.value.setScalar(0)
      if (!options.highQuality) dropShadow()
      return
    }
    shadow??=sunShadow(renderer,sheets.uniforms,beam)
    shadow.update(scene,model,plan)
    sunDirection.value.set(beam.x*sign,beam.y,beam.z)
    // Low sunshine is weaker and warmer.
    sunColor.value.setRGB(1,.90,.74).lerp(new Color(1,.70,.42),clamp(1-altitude/25,0,1))
      .multiplyScalar(2.3*Math.min(1,.45+beam.y))
  }
  const updateZoomLimit = watchZoomLimit(outside, orbit, ui.zoomLimit)
  // Movable furniture, only in a home that is being decorated. The caller
  // passes decor/furnish.js, so that the other homes never load it.
  const decor = options.decor?.open(renderer,sheets.uniforms,options.decor.edit && {
    host,canvas,ray:pointerRay,redraw:invalidate,
    now:()=>({plan,model,inside,camera:inside?indoor:outside,width,height,eye,focus,options}),
  })
  function furnish() {
    if (!decor) return
    if (decor.show(model,plan,options.decor)) invalidate()
    if (inside) stepAside()
    decor.arrange?.check()
    decor.arrange?.draw()
  }
  function draw(now) {
    updateZoomLimit()
    frame=0
    const elapsed=previous ? Math.min(.085,(now-previous)/1000) : 1/60
    previous=now
    refiner.begin(now,inside && options.highQuality ? .8 : 1)
    moveCamera(elapsed)
    light()
    const seeThrough=inside && options.showScenery && !!standpoint
    sheets.uniforms.seeThrough.value=seeThrough
    model.lookThrough(seeThrough)
    if (scenery) scenery.building.visible=scenery.backdrop.visible=seeThrough
    if (inside) {
      scene.background=daylight
      indoor.position.copy(world(eye.x,eye.y,eye.z))
      if (seeThrough) scenery.follow(indoor.position)
      indoor.rotation.set(eye.pitch,-eye.yaw*sign,0,'YXZ')
      nearby=nearbySash(model.sashes,eye,roomAt(plan,eye.x,eye.z))
      if (!nearby) nearby=nearbyDoor(model.doors,eye,focus)
      ui.marker(eye.x,eye.z,eye.yaw)
    } else {
      nearby=null
      scene.background=null
    }
    decor?.light(scene,model,plan)
    illuminate()
    mirrorFloor()
    panes?.update(model,inside && indoor,eye,seeThrough,options.highQuality,sharpness<1)
    renderer.render(scene,inside?indoor:outside)
    for (const old of retired.splice(0)) old.dispose()
    if (!inside) {
      const project=(x,z,y) => {
        const v = world(x,y??(options.cutaway?800:1650),z).project(outside)
        return [(v.x+1)*width/2,(1-v.y)*height/2]
      }
      ui.labels(project, outside.zoom)
    }
    decor?.arrange?.draw()
    ui.status(inside,focus,nearby?.isOpen,socket,!!nearby?.opening)
    if (inside) updateScenery()
    // A picture that is about to change is not worth refining.
    if (!pending || !scenery || !options.showScenery) refiner.end(now)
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
    // While arranging, a click beside the furniture only lets go of it.
    if (inside || decor?.arrange) return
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

  // What the next viewer of the same home cannot know from its options.
  function spot() {
    return {
      plan, eye:{...eye}, detailFov, closeUp,
      camera:{position:outside.position.clone(),target:orbit.target.clone(),zoom:outside.zoom},
      sashes:model.sashes.flatMap((sash,i)=>sash.isOpen ? [i] : []),
      socket:model.sockets.indexOf(socket),
    }
  }
  function resume(last) {
    if (inside) {
      Object.assign(eye,last.eye);
      ({detailFov,closeUp}=last)
    } else {
      outside.position.copy(last.camera.position)
      orbit.target.copy(last.camera.target)
      outside.zoom=last.camera.zoom
      outside.updateProjectionMatrix()
      orbit.update()
    }
    // Other options since then may have changed the windows and the outlets.
    if (last.plan===plan) {
      for (const i of last.sashes) model.toggleSash(model.sashes[i])
      socket=model.sockets[last.socket] ?? null
    }
    applyLayers()
    indoorProjection()
    ui.status(inside,focus,lastView.open,socket,lastView.sash)
  }
  function dispose() {
    disposed=true
    scenery?.dispose()
    events.abort()
    observer.disconnect()
    orbit.dispose()
    cancelAnimationFrame(frame)
    refiner.dispose()
    panes?.dispose()
    decor?.dispose()
    shadow?.dispose()
    for (const old of [...retired,model]) old.dispose()
    sheets.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  furnish()
  resize()
  // Retain the selected room on a change of floor, hand or expansion.
  if (lastView.inside) showRoom(initialRoom,false)
  else overview()
  if (lastView.spot) resume(lastView.spot)
  if (lastView.picture) refiner.cover(lastView.picture)
  prepare()
  return {
    arrange:decor?.arrange,
    overview,showRoom,showSocket,zoom,setFov,reset,usePanel,
    showAppliance(id,room) {
      const pose=applianceView(plan,viewObstacles(model),id,room)
      const location=pose && roomAt(plan,pose[0],pose[1])
      if (poses[location]) return showRoom(location,true,pose)
      // A custom furniture layout can occupy every close-up position.
      const space=plan.installation.air.find(a=>a.room===room)?.space
      if (id==='closer') showRoom('현관')
      else if (id==='air' || id==='ventilation' || id==='curtains') showRoom(poses[space]?space:'거실')
      else showRoom(id==='fan' || id==='bidet'?'욕실 1':'주방')
    },
    configure,openWindows,refit,
    steer(x,z) { stick.x=x; stick.z=z; invalidate() },
    dispose,
    // Give everything back except for the last picture, which stays in place
    // of the canvas. The next viewer goes on from there.
    leave() {
      const left={picture:refiner.take(present,width,height),spot:spot()}
      dispose()
      return left
    },
  }
}
