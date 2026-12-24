import { usesPlanProfile } from './types.js'
import {
  Color, OrthographicCamera, PerspectiveCamera, Plane, Raycaster, Scene, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildModel } from './model.js'
import { reflection } from './reflections.js'
import { clearAt, move, nearbyDoor, roomAt, planViews, kitchenView } from './movement.js'

const clamp = (n,a,b)=>Math.min(b,Math.max(a,n))
const deg = Math.PI/180
const daylight = new Color('#e8f2f6')

export function createViewer(host, plan, ui, options, lastView) {
  let model = buildModel(plan,()=>invalidate())
  const scene = new Scene()
  scene.add(model.root)
  const renderer = new WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
  const pane = reflection(scene,renderer,plan)
  const canvas = renderer.domElement
  canvas.tabIndex=0
  canvas.setAttribute('aria-label',plan.key+' 3D 세대 · WASD로 이동 · 드래그로 회전')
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
    if (shell || Object.keys(plan.paid).length) model.show({inside:true})
    const rooms=planViews(plan,model.obstacles)
    const feature=kitchenView(plan)
    if (feature) rooms[feature.name]=feature.pose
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
  let inside=false, focus=initialRoom, nearby=null
  let width=1, height=1, frame=0, previous=0
  let overviewWidth=17100, overviewHeight=tower?17000:11700
  const events = new AbortController()
  const listen = (el,type,handler) => el.addEventListener(type,handler,{signal:events.signal})
  const resetInput = () => { keys.clear(); stick.x=stick.z=0 }
  const invalidate = () => { if (!frame) frame=requestAnimationFrame(draw) }

  function resize() {
    width = host.clientWidth || 1
    height = host.clientHeight || 1
    const aspect = width/height
    const ratio = Math.min(window.devicePixelRatio,2,Math.sqrt(2600000/(width*height)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(width,height,false)
    const vertical = Math.max(overviewHeight*height/Math.max(height-155,height*.68),overviewWidth/aspect)
    outside.left = -vertical*aspect/2
    outside.right = -outside.left
    outside.top = vertical/2
    outside.bottom = -vertical/2
    outside.updateProjectionMatrix()
    indoor.aspect = aspect
    indoor.fov = clamp(99-18*aspect,57,91)
    indoor.updateProjectionMatrix()
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  orbit.addEventListener('change',invalidate)

  function applyLayers() {
    model.show({inside,...options})
    // Enabling the furniture while standing in an empty footprint.
    if (inside && !clearAt(eye.x,eye.z,model.obstacles)) place(focus)
    invalidate()
  }
  function configure(next,nextPlan=plan) {
    options=next
    if (nextPlan!==plan) {
      // Options change interior geometry only. Preserve the renderer,
      // orbit, zoom, and the current eye if it is still in a clear spot.
      const replacement=buildModel(nextPlan,invalidate)
      const closed=new Set(model.doors.filter(d=>!d.isOpen).map(d=>d.at.join()))
      const previousRoom=inside && roomAt(plan,eye.x,eye.z)
      scene.remove(model.root)
      model.dispose()
      plan=nextPlan
      pane?.setPlan(plan)
      model=replacement
      scene.add(model.root)
      poses=cameras()
      for (const door of model.doors) if (closed.has(door.at.join())) door.isOpen=false
      nearby=null
      if (inside) {
        const current=roomAt(plan,eye.x,eye.z)
        if (current && current!==previousRoom) focus=current
      }
      if (!poses[focus]) focus=focus==='주방 장식장'?'주방':'거실'
    }
    applyLayers()
  }
  function place(name) {
    const [x,z,tx,tz,y=1490] = poses[name]
    Object.assign(eye,{x,z,y,yaw:Math.atan2(tx-x,z-tz),
      pitch:name.startsWith('욕실')?-.17:name.startsWith('침실')?-.21:-.095})
    focus=name
  }
  function showRoom(name,focusCanvas=true) {
    if (!poses[name]) return
    resetInput()
    place(name)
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
  function overview(top=false) {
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
        const values=plan.frame.points.flatMap(([x,z])=>[0,2400].map(y=>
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
      showRoom(focus)
      resize()
    } else overview()
  }
  function zoom(factor) {
    if (inside) {
      indoor.fov=clamp(indoor.fov/factor,35,85)
      indoor.updateProjectionMatrix()
    } else {
      outside.zoom=clamp(outside.zoom*factor,orbit.minZoom,orbit.maxZoom)
      outside.updateProjectionMatrix()
    }
    invalidate()
  }

  function walk(dx,forward) {
    const c=Math.cos(eye.yaw),s=Math.sin(eye.yaw)
    move(eye,c*dx*sign+s*forward,s*dx*sign-c*forward,model.obstacles,plan.frame.points)
    const current=roomAt(plan,eye.x,eye.z)
    if (poses[current]) focus=current
  }
  function useDoor() {
    if (inside && nearby) {
      if (!model.toggleDoor(nearby,eye)) ui.blocked()
      invalidate()
    }
    canvas.focus({preventScroll:true})
  }
  function moveCamera(elapsed) {
    const dx = axis('KeyD','KeyA')+stick.x
    const forward = axis('KeyW','KeyS')+axis('ArrowUp','ArrowDown')+stick.z
    const turn = axis('ArrowRight','ArrowLeft')
    if (!dx && !forward && !turn) return
    const step=elapsed/Math.max(1,Math.hypot(dx,forward))
    if (inside) {
      eye.yaw+=sign*turn*elapsed*1.9
      walk(dx*step*2050,forward*step*2050)
    } else {
      // OrbitControls takes drag deltas in pixels, even after rotating or zooming.
      const pixels=step*Math.min(width,height)*.6
      orbit.pan(-dx*pixels,forward*pixels)
    }
    invalidate()
  }
  function draw(now) {
    frame=0
    const elapsed=previous ? Math.min(.085,(now-previous)/1000) : 1/60
    previous=now
    moveCamera(elapsed)
    if (inside) {
      scene.background=daylight
      indoor.position.copy(world(eye.x,eye.y,eye.z))
      indoor.rotation.set(eye.pitch,-eye.yaw*sign,0,'YXZ')
      nearby=nearbyDoor(model.doors,eye,focus)
      ui.marker(eye.x,eye.z,eye.yaw)
    } else {
      nearby=null
      scene.background=null
    }
    pane?.update(eye,inside,options.layout.shown.vanity)
    renderer.render(scene,inside?indoor:outside)
    if (!inside) {
      const project=(x,z) => {
        const v = world(x,options.cutaway?800:1650,z).project(outside)
        return [(v.x+1)*width/2,(1-v.y)*height/2]
      }
      ui.labels(project)
    }
    ui.status(inside,focus,nearby?.isOpen)
  }

  let drag=null
  function clickPlan(event) {
    const rect=canvas.getBoundingClientRect()
    const ray=new Raycaster()
    ray.setFromCamera({x:2*(event.clientX-rect.left)/width-1,y:1-2*(event.clientY-rect.top)/height},outside)
    const hit=ray.ray.intersectPlane(new Plane(new Vector3(0,1,0),0),new Vector3())
    if (hit) {
      showRoom(roomAt(plan,flip(hit.x),hit.z))
    }
  }
  listen(canvas,'pointerdown',event=>{
    canvas.focus({preventScroll:true})
    if (!event.isPrimary || event.button!==0) {drag=null; return}
    drag={x:event.clientX,z:event.clientY,id:event.pointerId,distance:0}
    if (inside) canvas.setPointerCapture(event.pointerId)
  })
  listen(canvas,'pointermove',event=>{
    if (event.pointerId!==drag?.id) return
    const dx=event.clientX-drag.x, dy=event.clientY-drag.z
    drag.x=event.clientX
    drag.z=event.clientY
    drag.distance+=Math.hypot(dx,dy)
    if (!inside) return
    const scale=indoor.fov*deg/height*1.45
    eye.yaw+=dx*scale*sign
    eye.pitch=clamp(eye.pitch-dy*scale,-1.4,1.4)
    invalidate()
  })
  listen(canvas,'pointerup',event=>{
    if (event.pointerId!==drag?.id) return
    if (drag.distance<5 && !inside) clickPlan(event)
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
    if (event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey) return
    const {code,target}=event
    const wasd=['KeyW','KeyA','KeyS','KeyD'].includes(code)
    // The render loop handles held keys. Ignore repeats after losing focus.
    if (wasd && event.repeat) return
    if (target!==canvas) {
      if (!wasd || target.isContentEditable || target.closest?.('input,textarea,select,dialog,[role="menu"]')) return
      canvas.focus({preventScroll:true})
    }
    if (code==='Home') reset()
    else if (code==='Equal'||code==='NumpadAdd') zoom(1.2)
    else if (code==='Minus'||code==='NumpadSubtract') zoom(1/1.2)
    else if (inside && code==='Escape') overview()
    else if (inside && code==='KeyE' && !event.repeat) useDoor()
    else if (wasd || (inside && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))) {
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
    overview,showRoom,zoom,reset,useDoor,
    configure,
    steer(x,z) { stick.x=x; stick.z=z; invalidate() },
    dispose() {
      events.abort()
      observer.disconnect()
      orbit.dispose()
      cancelAnimationFrame(frame)
      pane?.dispose()
      model.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
