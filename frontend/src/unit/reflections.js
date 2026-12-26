import { finish, toneMap } from './materials.js'
import { requestShaders } from '../render/shaders.js'
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, HalfFloatType, LinearMipmapLinearFilter, Matrix4, Mesh,
  PerspectiveCamera, Plane, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three'

// Opacity straight on and what it gains at a glancing angle. The outer
// windows are painted, so their reflection can cover more of the surface.
const looks = {
  mirror:  {tint:'#f3fafb',opacity:.94,edge:0},
  window:  {tint:'#9caeb0',opacity:.52,edge:.2},
  // By day the room is only a faint image on a window with a view.
  open:    {tint:'#d3dfe0',opacity:.05,edge:.42},
  clear:   {tint:'#d3dfe0',opacity:.17,edge:.55},
  cabinet: {tint:'#d8d4cd',opacity:.24,edge:.45},
  blackGlass: {tint:'#aab7c6',opacity:.48,edge:.38},
}
const kinds = {[finish.mirror]:'mirror',[finish.frosted]:'window',[finish.cabinetGlass]:'cabinet',
  [finish.blackGlass]:'blackGlass'}

// Every upright sheet of glass and mirror in the visible layers, in plan
// coordinates. Sashes, doors and mirrored fittings move with their mesh.
export function reflectivePanes(meshes) {
  const panes = [], corner = new Vector3()
  for (const mesh of meshes) {
    if (!mesh.visible || !mesh.userData.panes?.length) continue
    mesh.updateMatrix()
    const {surface} = mesh.geometry.attributes
    for (const {box:[x,y,z,w,h,d],inset,vertex} of mesh.userData.panes) {
      const kind = !mesh.material.transparent ? kinds[surface.getX(vertex)] :
        mesh.name.startsWith('tall/') ? 'cabinet' : 'clear'
      if (!kind) continue
      const [a,b] = [corner.set(x,y,z).applyMatrix4(mesh.matrix).toArray(),
        corner.set(x+w,y+h,z+d).applyMatrix4(mesh.matrix).toArray()]
      const min = a.map((p,i)=>Math.min(p,b[i])), max = a.map((p,i)=>Math.max(p,b[i]))
      const vertical = max[0]-min[0]<max[2]-min[2]
      const [n,u] = vertical ? [0,2] : [2,0]
      panes.push({kind,vertical,back:min[n],front:max[n],
        start:min[u]+inset,end:max[u]-inset,bottom:min[1]+inset,top:max[1]-inset})
    }
  }
  return panes
}

// One reflection serves all panes of a mirror or a window. Both tracks of
// a double window are close enough to share the plane nearest the eye.
export function reflectiveGroups(panes) {
  const groups = []
  for (const pane of panes) {
    const near = other => {
      if (other.vertical!==pane.vertical) return false
      const [depth,gap] = pane.kind==='window' || pane.kind==='clear' ? [160,200] : [1,12]
      const family = kind => kind==='clear' ? 'window' : kind
      return family(other.kind)===family(pane.kind) &&
        Math.abs(other.back+other.front-pane.back-pane.front)/2<=depth &&
        Math.max(other.start,pane.start)-Math.min(other.end,pane.end)<=gap &&
        Math.max(other.bottom,pane.bottom)-Math.min(other.top,pane.top)<=gap
    }
    const joined = groups.filter(group=>group.some(near))
    for (const group of joined) groups.splice(groups.indexOf(group),1)
    groups.push([pane,...joined.flat()])
  }
  return groups.map(panes=>({panes,vertical:panes[0].vertical,mirror:panes[0].kind==='mirror',
    back:Math.min(...panes.map(p=>p.back)),front:Math.max(...panes.map(p=>p.front))}))
}

// The side of a group that faces the viewer, or 0 between its panes.
export const facingSide = ({vertical,back,front},eye) => {
  const n = vertical ? eye.x : eye.z
  return n>front ? 1 : n<back ? -1 : 0
}

// Clear of the painted glass, but behind the seals and lock stiles.
const lift = 2
const plan3 = (vertical,n,u,y) => vertical ? [n,y,u] : [u,y,n]
const corners = ({start,end,bottom,top}) => [[start,bottom],[end,bottom],[end,top],[start,top]]

// Look for one clear line to the glass, so that windows in other rooms cost
// nothing. The margin skips the reveal and the stiles around the pane.
export function inSight({panes,vertical},side,eye,blocked) {
  const from = [eye.x,eye.y,eye.z]
  for (const {start,end,bottom,top,back,front} of panes) {
    const columns = Math.ceil((end-start)/300), rows = Math.ceil((top-bottom)/450)
    for (let i=0;i<columns;i++) for (let j=0;j<rows;j++) {
      const at = plan3(vertical,side>0?front:back,
        start+(end-start)*(i+.5)/columns,bottom+(top-bottom)*(j+.5)/rows)
      if (!blocked(from,at,260)) return true
    }
  }
  return false
}

function geometry({panes,vertical},side,open) {
  const position = [], tint = [], look = [], index = []
  const color = new Color()
  const view = open && panes.some(pane=>pane.kind==='window')
  for (const pane of panes) {
    const {opacity,edge,tint:hex} = looks[view ? 'open' : pane.kind]
    const n = side>0 ? pane.front+lift : pane.back-lift
    const first = position.length/3
    color.set(hex)
    for (const [u,y] of corners(pane)) {
      position.push(...plan3(vertical,n,u,y))
      tint.push(color.r,color.g,color.b)
      look.push(opacity,edge)
    }
    index.push(first,first+1,first+2, first,first+2,first+3)
  }
  return new BufferGeometry().setIndex(index)
    .setAttribute('position',new Float32BufferAttribute(position,3))
    .setAttribute('tint',new Float32BufferAttribute(tint,3))
    .setAttribute('look',new Float32BufferAttribute(look,2))
}

// Bounds of the panes on the screen of a camera, or undefined off screen.
// Clip each pane just before the lens, where a walker can stand.
const from4 = new Vector4(), clip4 = Array.from({length:4},()=>new Vector4())
export function screenRect(geometry,matrix,near=28) {
  let [left,bottom,right,top] = [1,1,-1,-1]
  const {position} = geometry.attributes
  function add({x,y,w}) {
    left=Math.min(left,x/w); right=Math.max(right,x/w)
    bottom=Math.min(bottom,y/w); top=Math.max(top,y/w)
  }
  for (let i=0;i<position.count;i+=4) {
    clip4.forEach((p,k)=>p.set(position.getX(i+k),position.getY(i+k),position.getZ(i+k),1).applyMatrix4(matrix))
    clip4.forEach((p,k)=>{
      const next = clip4[(k+1)%4]
      if (p.w>=near) add(p)
      if ((p.w<near)!==(next.w<near)) add(from4.lerpVectors(p,next,(near-p.w)/(next.w-p.w)))
    })
  }
  left=Math.max(-1,left); bottom=Math.max(-1,bottom)
  right=Math.min(1,right); top=Math.min(1,top)
  if (right>left && top>bottom) return {left,bottom,right,top}
}

const vertexShader = /* glsl */ `
  attribute vec3 tint;
  attribute vec2 look;
  varying vec3 color, view;
  varying vec2 mixing;
  varying vec4 at;
  void main() {
    vec4 world = modelMatrix*vec4(position,1.);
    view = cameraPosition-world.xyz;
    color = tint;
    mixing = look;
    gl_Position = at = projectionMatrix*viewMatrix*world;
  }
`
const fragmentShader = /* glsl */ `
  uniform sampler2D image;
  uniform vec3 normal;
  uniform vec4 rect;
  uniform vec2 extent;
  uniform bool highQuality;
  uniform float skyAmount;
  varying vec3 color, view;
  varying vec2 mixing;
  varying vec4 at;
  void main() {
    float slope = 1.-abs(dot(normalize(view),normal));
    // A flat mirror shows the reversed image straight behind each pixel.
    // The outer track of a window then continues the image of the inner one.
    vec2 uv = (vec2(-1.,1.)*at.xy/at.w-rect.xy)/(rect.zw-rect.xy)*extent;
    uv = clamp(uv,.5/vec2(textureSize(image,0)),extent-.5/vec2(textureSize(image,0)));
    float opacity=mixing.x+mixing.y*slope*slope*slope;
    if (highQuality && mixing.y>0.) {
      // At night a lit room becomes more visible in the exterior glass.
      // Preserve the view straight ahead and strengthen grazing reflections.
      float front=mixing.x;
      if (front<.1) front+=.095*(1.-skyAmount);
      opacity=mix(front,.93,pow(max(0.,slope),5.));
    }
    gl_FragColor = vec4(texture2D(image,uv).rgb*color,opacity);
    ${toneMap}
    #include <colorspace_fragment>
  }
`

// Reflections are drawn one after another into a single target, each just
// before its own panes. Only the part of the view that a pane covers is
// drawn, at the resolution it has on the screen.
// Small panes use a small target, because clearing and resolving
// always covers a whole one. Each is allocated when first needed.
const targetSizes = [[320,200],[640,400],[1280,800]]
const [targetWidth,targetHeight] = targetSizes.at(-1)
const maxGroups = 8, minPixels = 500

// `shared` holds the uniforms of the surface material, which mixes the
// mirrored room into the floor itself.
export function reflections(scene,renderer,shared) {
  // Without float targets the painted glass and mirrors stay as they are.
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null
  const targets = targetSizes.map(([w,h])=>{
    const target = new WebGLRenderTarget(w,h,{samples:4,type:HalfFloatType})
    target.scissorTest = true
    return target
  })
  const material = new ShaderMaterial({
    vertexShader,fragmentShader,transparent:true,depthWrite:false,side:DoubleSide,
    uniforms:{image:{value:null},normal:{value:new Vector3()},highQuality:{value:false},skyAmount:shared.skyAmount,
      rect:{value:new Vector4()},extent:{value:new Vector2()}},
  })
  const holder = new Group()
  holder.matrixAutoUpdate = false
  scene.add(holder)
  const lens = new PerspectiveCamera()
  const plane = new Plane(), normal = new Vector3(), point = new Vector3(), eye = new Vector3()
  const forward = new Vector3(), matrix = new Matrix4(), crop = new Matrix4()
  const clip = new Vector4(), q = new Vector4(), size = new Vector2()
  let groups = [], model, revision, open = false, ground = null

  // Place the lens behind a mirror and return its uncropped projection.
  function reflect(camera) {
    plane.setFromNormalAndCoplanarPoint(normal,point)
    // Reflect the camera itself. Its image comes out reversed.
    eye.setFromMatrixPosition(camera.matrixWorld)
    lens.position.copy(eye).addScaledVector(normal,-2*plane.distanceToPoint(eye))
    camera.getWorldDirection(forward).reflect(normal)
    lens.up.setFromMatrixColumn(camera.matrixWorld,1).reflect(normal)
    lens.lookAt(forward.add(lens.position))
    lens.far = camera.far
    lens.updateMatrixWorld()
    lens.projectionMatrix.copy(camera.projectionMatrix)
  }
  // Move the near plane onto the glass (Lengyel, Oblique View Frustum
  // Depth Projection), so that nothing behind it can appear in front.
  function clipBehind() {
    plane.applyMatrix4(lens.matrixWorldInverse)
    const p = lens.projectionMatrix.elements
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
    q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14])
    clip.multiplyScalar(2/clip.dot(q))
    p[2]=clip.x; p[6]=clip.y; p[10]=clip.z+1; p[14]=clip.w
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
  }

  function draw(mesh,camera) {
    const {vertical,side,n,rect:{left:r,bottom,right:l,top}} = mesh.userData
    const left = -l, right = -r
    normal.fromArray(plan3(vertical,side,0,0)).transformDirection(holder.matrixWorld)
    point.fromArray(plan3(vertical,n,0,0)).applyMatrix4(holder.matrixWorld)
    reflect(camera)
    renderer.getDrawingBufferSize(size)
    const scale=mesh.userData.scale
    const w = Math.max(1,Math.min(targetWidth,Math.ceil((right-left)/2*size.x*scale)))
    const h = Math.max(1,Math.min(targetHeight,Math.ceil((top-bottom)/2*size.y*scale)))
    const sx = 2/(right-left), sy = 2/(top-bottom)
    crop.set(sx,0,0,-sx*(left+right)/2, 0,sy,0,-sy*(bottom+top)/2, 0,0,1,0, 0,0,0,1)
    lens.projectionMatrix.premultiply(crop)
    material.uniforms.normal.value.copy(normal)
    material.uniforms.rect.value.set(left,bottom,right,top)
    const target = targets.find(t=>w<=t.width && h<=t.height)
    material.uniforms.image.value = target.texture
    material.uniforms.extent.value.set(w/target.width,h/target.height)
    material.uniformsNeedUpdate = true
    clipBehind()

    target.viewport.set(0,0,w,h)
    target.scissor.set(0,0,w,h)
    const previous = renderer.getRenderTarget()
    holder.visible = false
    renderer.setRenderTarget(target)
    // The glass itself does not write depth. The clear before it must.
    renderer.state.buffers.depth.setMask(true)
    renderer.render(scene,lens)
    renderer.setRenderTarget(previous)
    holder.visible = true
  }

  // Turning on the spot changes nothing about what blocks the view.
  function sighted(group,side,{x,y,z}) {
    const seen = (group.sight??={})[side]??={}
    if (seen.x!==x || seen.y!==y || seen.z!==z)
      Object.assign(seen,{x,y,z,clear:inSight(group,side,{x,y,z},model.blocked)})
    return seen.clear
  }
  function clear() {
    for (const mesh of holder.children) mesh.geometry.dispose()
    holder.clear()
    groups = []
  }
  // The geometry stays in plan coordinates, like the model's own meshes.
  function surface(group,side) {
    const mesh = new Mesh(geometry(group,side,open),material)
    mesh.userData = {vertical:group.vertical,side,n:side>0?group.front+lift:group.back-lift}
    mesh.geometry.computeBoundingSphere()
    const {center} = mesh.geometry.boundingSphere
    mesh.position.copy(center)
    mesh.geometry.translate(-center.x,-center.y,-center.z)
    mesh.visible = false
    mesh.renderOrder = group.mirror ? -1 : 1
    mesh.onBeforeRender = (_,__,camera)=>draw(mesh,camera)
    holder.add(mesh)
    return mesh
  }
  // seeThrough: the outer windows show the scenery instead of paint.
  function update(next,camera,walker,seeThrough=false,highQuality=false,moving=false) {
    holder.visible = !!camera
    material.uniforms.highQuality.value=highQuality
    if (!camera) return
    if (model!==next || revision!==next.revision || open!==seeThrough) {
      clear()
      open = seeThrough
      model = next
      revision = next.revision
      next.root.updateMatrix()
      holder.matrix.copy(next.root.matrix)
      holder.matrixWorldNeedsUpdate = true
      groups = reflectiveGroups(reflectivePanes(next.root.children))
    }
    for (const mesh of holder.children) mesh.visible = false
    camera.updateMatrixWorld()
    renderer.getDrawingBufferSize(size)
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(holder.matrix)
    const seen = []
    // At 5% reflectance a small window contributes very little detail.
    // Mirrors and dark appliance glass stay sharp even during a walk.
    const area=size.x*size.y
    const limit=highQuality ? (moving?2:4) : maxGroups
    for (const group of groups) {
      const side = facingSide(group,walker)
      if (!side) continue
      const mesh = (group.surfaces??={})[side] ??= surface(group,side)
      mesh.updateMatrix()
      const rect = screenRect(mesh.geometry,crop.multiplyMatrices(matrix,mesh.matrix))
      if (!rect) continue
      mesh.userData.rect = rect
      const pixels = (rect.right-rect.left)*(rect.top-rect.bottom)/4*size.x*size.y
      const faint=highQuality && seeThrough && group.panes.some(p=>p.kind==='window')
      mesh.userData.scale=faint ? (moving ? .45 : .75) : 1
      if (pixels>=minPixels && (!faint || pixels>=area*(moving ? .035 : .008)))
        seen.push({group,side,mesh,pixels})
    }
    let count = 0
    for (const {group,side,mesh} of seen.sort((a,b)=>
      (highQuality && Number(b.group.mirror)-Number(a.group.mirror)) || b.pixels-a.pixels)) {
      if (!sighted(group,side,walker)) continue
      mesh.visible = true
      if (++count===limit) break
    }
  }
  // Draw the room as the floor mirrors it. The blur in the material hides
  // the lower resolution. Call before update() for each new view; samples of
  // the same view can share the picture and only turn the blur.
  function floor(camera,sample=0) {
    shared.floorGloss.value = camera ? 1 : 0
    if (!camera) {
      if (ground) releaseFloor()
      return
    }
    renderer.getDrawingBufferSize(size)
    shared.floorView.value.set(1/size.x,1/size.y,size.y/size.x,5.588*sample)
    if (sample) return
    const w = Math.ceil(size.x/2), h = Math.ceil(size.y/2)
    if (ground?.width!==w || ground?.height!==h) {
      ground?.dispose()
      ground = new WebGLRenderTarget(w,h,{type:HalfFloatType,generateMipmaps:true,minFilter:LinearMipmapLinearFilter})
    }
    camera.updateMatrixWorld()
    normal.set(0,1,0)
    point.set(0,3,0)
    reflect(camera)
    clipBehind()
    shared.floorEye.value.setFromMatrixPosition(camera.matrixWorld)
    // A target cannot be read while it is being drawn.
    shared.floorImage.value = null
    const previous = renderer.getRenderTarget(), visible = holder.visible
    holder.visible = false
    renderer.setRenderTarget(ground)
    renderer.state.buffers.depth.setMask(true)
    renderer.render(scene,lens)
    renderer.setRenderTarget(previous)
    holder.visible = visible
    shared.floorImage.value = ground.texture
  }
  function releaseFloor() {
    shared.floorImage.value = null
    ground.dispose()
    ground = null
  }
  // Give back what the next frame draws again.
  function release() {
    if (ground) releaseFloor()
    for (const target of targets) target.dispose()
  }
  // Compile the shaders of the mirrored scene, and of the glass showing it.
  function prepare() {
    requestShaders(renderer,scene,lens,true)
    requestShaders(renderer,new Mesh(geometry({panes:[]},1),material),lens)
  }
  return {update,floor,prepare,release,dispose() {
    release()
    clear()
    scene.remove(holder)
    material.dispose()
  }}
}
