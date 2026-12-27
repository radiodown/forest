import {
  BackSide, BoxGeometry, BufferAttribute, CanvasTexture, Color, CubeCamera, CustomBlending, DepthTexture,
  DirectionalLight, FogExp2, Group, HemisphereLight, LinearMipmapLinearFilter, MathUtils, MaxEquation, Mesh,
  MeshBasicMaterial, OneFactor, OrthographicCamera, PCFShadowMap, PlaneGeometry, RepeatWrapping,
  SRGBColorSpace, Scene, ShaderMaterial, SphereGeometry, TextureLoader, Vector2, Vector3, WebGLCoordinateSystem,
  WebGLCubeRenderTarget, WebGLRenderTarget, ZeroFactor,
} from 'three'
import { sunAt } from '../siteMetrics.js'
import { requestShaders, shadersReady } from '../../render/shaders.js'
import { homeStack } from '../../unit/stack.js'
import { grounds } from './grounds.js'
import { textureFor } from './materials.js'
import { placeHome, restOfBuilding, stackHeights } from './ownBuilding.js'
import { surroundings, patchNames } from './surroundings.js'
import { facadeMaterial, facadeTexture, floorBase, homeWindow, shadowOnly, towerGeometry } from './towers.js'
import envelopes from '../cad/envelopes.json' with { type:'json' }
import dataURL from '../cad/surroundings.json?url&no-inline'
import innerURL from '../cad/surroundings-inner.webp'
import nearURL from '../cad/surroundings-near.webp'
import farURL from '../cad/surroundings-far.webp'

const rad = Math.PI/180
const pictureURLs = {inner:innerURL,near:nearURL,far:farURL}

// The files are the same for every home. Keep them for the next floor.
let files
function loadFiles() {
  files ??= Promise.all([
    fetch(dataURL).then(reply=>{
      if (!reply.ok) throw new Error('surroundings '+reply.status)
      return reply.json()
    }),
    ...patchNames.map(name=>new TextureLoader().loadAsync(pictureURLs[name]).then(texture=>texture.image)),
  ]).catch(error=>{
    files = null
    throw error
  })
  return files
}

// One bay of one storey, repeated over the neighbouring buildings.
function neighbourFacade() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0,0,64,64)
  ctx.fillStyle = '#7d8b96'
  ctx.fillRect(11,17,42,31)
  ctx.fillStyle = '#d5d7d6'
  ctx.fillRect(31,17,2,31)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

// Woods are the only dark green in the ground pictures.
function woodland(data,[inner,near]) {
  const [small,large] = [[inner,data.inner],[near,data.near]].map(([image,{size}])=>{
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 512
    const ctx = canvas.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(image,0,0,512,512)
    const {data:pixels} = ctx.getImageData(0,0,512,512)
    return (x,z)=>{
      const i = (Math.floor((z/size+.5)*512)*512+Math.floor((x/size+.5)*512))*4
      return pixels[i+1]<138 && pixels[i+1]>pixels[i]+13 && pixels[i+1]>pixels[i+2]+22
    }
  })
  return (x,z)=>(Math.max(Math.abs(x),Math.abs(z))<data.inner.size/2-2 ? small : large)(x,z)
}

// Horizon, a third of the way up and overhead, by altitude of the sun.
const skies = [
  [-8,['#273043','#1c2536','#121a29']],
  [1,['#e9b48c','#a9a4b4','#5f7396']],
  [14,['#e6dfd4','#afc4d8','#6f98c4']],
  [35,['#dfe8ed','#a6c8e4','#5b92cb']],
].map(([altitude,colors])=>[altitude,colors.map(c=>new Color(c))])
function skyAt(altitude) {
  const next = skies.findIndex(([a])=>a>altitude)
  if (next<0) return skies.at(-1)[1]
  if (!next) return skies[0][1]
  const [[a,from],[b,to]] = [skies[next-1],skies[next]]
  return from.map((c,i)=>c.clone().lerp(to[i],(altitude-a)/(b-a)))
}

function dome([horizon,middle,zenith]) {
  const geometry = new SphereGeometry(100,24,32)
  const {position} = geometry.attributes
  const colors = new Float32Array(position.count*3), color = new Color()
  for (let i=0;i<position.count;i++) {
    const up = Math.max(0,position.getY(i)/100)
    if (up<.34) color.lerpColors(horizon,middle,up/.34)
    else color.lerpColors(middle,zenith,(up-.34)/.66)
    color.toArray(colors,i*3)
  }
  geometry.setAttribute('color',new BufferAttribute(colors,3))
  const mesh = new Mesh(geometry,new MeshBasicMaterial({
    vertexColors:true,side:BackSide,fog:false,depthTest:false,depthWrite:false,
  }))
  mesh.renderOrder = -1
  return mesh
}

function dispose(scene) {
  const resources = new Set()
  scene.traverse(object=>{
    if (object.isInstancedMesh || object.isLight) object.dispose()
    if (!object.isMesh) return
    resources.add(object.geometry)
    for (const material of [object.material].flat()) {
      resources.add(material)
      if (material.map) resources.add(material.map)
    }
  })
  for (const resource of resources) resource.dispose()
}

// After sunset some homes have their lights on. Every window takes its own
// chance from the number of its wall panel, its bay and its storey. Seen
// from afar, where a window is smaller than a pixel, use the average.
const glow = 'vec3 glow(vec3 seed) { float a = fract(sin(dot(seed,vec3(12.9898,78.233,37.719)))*43758.5453);\n'+
  ' return mix(vec3(1.,.72,.41),vec3(.93,.92,.82),fract(a*17.))*(.35+.5*fract(a*31.))*step(a,lit); }\n'
const lamps = {
  // Living rooms, bedrooms, services, lobbies and shops of facadeTexture().
  estate:`float tile = floor(vMapUv.x*8.), high = fract(vMapUv.y);
    vec2 span = tile<2.5 ? vec2(.2,.91) : tile<3.5 ? vec2(.44,.85) : vec2(.1,.85);
    float glass = step(.5,tile)*(1.-step(4.5,tile)*step(tile,6.5))*step(span.x,high)*step(high,span.y);
    vec3 lamp = tile>3.5 ? vec3(.5,.4,.26) : glow(vec3(panel,floor(vMapUv.y),tile));
    float blur = smoothstep(.25,.8,fwidth(vMapUv.y));`,
  // The single bay of neighbourFacade().
  town:`vec2 at = fract(vMapUv);
    float glass = step(.18,at.x)*step(at.x,.82)*step(.26,at.y)*step(at.y,.73)*step(.01,abs(vMapUv.x)+abs(vMapUv.y));
    vec3 lamp = glow(vec3(panel,floor(vMapUv)));
    float blur = smoothstep(.25,.8,max(fwidth(vMapUv.x),fwidth(vMapUv.y)));`,
}
function lightUp({geometry,material},kind,{strength,share}) {
  if (!strength) return
  const {array} = geometry.index, panel = new Float32Array(geometry.attributes.position.count)
  for (let i=0;i<array.length;i+=3) for (let k=0;k<3;k++) panel[array[i+k]] = array[i]%4093
  geometry.setAttribute('panel',new BufferAttribute(panel,1))
  material.onBeforeCompile = shader=>{
    Object.assign(shader.uniforms,{night:{value:strength},lit:{value:share}})
    shader.vertexShader = 'attribute float panel; varying float vPanel;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPanel = panel;')
    shader.fragmentShader = 'uniform float night, lit; varying float vPanel;\n'+glow+
      shader.fragmentShader.replace('#include <opaque_fragment>',`{
        float panel = floor(vPanel+.5);
        ${lamps[kind]}
        outgoingLight += night*glass*mix(lamp,vec3(.6,.5,.38)*lit,blur);
      }
      #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = ()=>'lamps/'+kind
}

// The alpha of the cube map holds this many metres over the distance of what
// it shows: 1 for anything as close as this, 0 for the sky.
const closest = 3
// The most that a pixel may move, as a slope. Trees by the window would tear
// apart beyond that, while buildings can follow the visitor much further.
const steepest = .15

// The cube map as seen from anywhere near the point that it was drawn from.
// A plain background would stand still while the visitor walks and then jump
// with the next picture. Look up how far away each pixel is instead, and find
// the place in the picture that shows the same spot. `from` is the way that
// the visitor has walked since, in metres. Reflections use it as well, not the
// place of their own camera, which can be many metres behind the glass. Draw
// this after the rooms, so that only the pixels in the windows pay for it.
function backdrop(sunlight,darkness) {
  const mesh = new Mesh(new BoxGeometry(2,2,2),new ShaderMaterial({
    vertexShader:`varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader:`uniform samplerCube image; uniform vec3 from; uniform float sunlight, darkness, gain; varying vec3 ray;
      // Keep the first 12 m sharp. The cube stores closest / distance,
      // so the blur radius tends to a fixed angle as the view recedes.
      vec3 nightView(vec4 field,vec3 at,vec3 dx,vec3 dy) {
        float radius = .0048*darkness*(1.-12.*field.a/${closest.toFixed(2)});
        if (radius<=0.) return field.rgb;
        float pixels = radius/length(dy);
        vec3 u = dx*max(1.,pixels), v = dy*max(1.,pixels);
        // Overlap six filtered samples around the centre for round lights.
        vec3 sum = textureGrad(image,at,u,v).rgb;
        for (int i=0;i<6;i++) {
          float angle = float(i)*radians(60.);
          sum += textureGrad(image,at+cos(angle)*u+sin(angle)*v,u,v).rgb;
        }
        // A coarser mip spreads just the highlights beyond the disc.
        vec3 halo = textureGrad(image,at,4.*u,4.*v).rgb;
        vec3 light = max(halo-mix(.45,.045,darkness),0.)*vec3(.5,.28,.14);
        return mix(field.rgb,sum/7.+light,smoothstep(0.,1.,pixels));
      }
      void main() {
        vec3 to = normalize(ray), at = to;
        float along = dot(from,to), aside = along*along-dot(from,from);
        float nearest = ${steepest.toFixed(2)}/max(.001,length(from));
        for (int i=0;i<4;i++) {
          float near = min(nearest,textureLod(image,at,0.).a/${closest.toFixed(2)});
          at = to+from*near/(sqrt(1.+aside*near*near)-along*near);
        }
        // Edges in the distance would otherwise pick a blurred mipmap.
        vec3 dx = dFdx(to), dy = dFdy(to);
        vec4 field = textureGrad(image,at,dx,dy);
        if (sunlight>0.) {
          float haze = .006+.038*(1.-smoothstep(0.,.12,field.a));
          vec3 outdoor = mix(field.rgb,vec3(.85,.94,1.),haze);
          // Brighter than the room, but as colourful as the picture itself.
          float light = dot(outdoor,vec3(.2126,.7152,.0722));
          vec3 bright = mix(1.-exp(-outdoor*1.9),outdoor*(1.-exp(-light*1.9))/max(light,.001),.6);
          field.rgb = mix(field.rgb,min(bright,1.),sunlight);
        } else if (darkness>0.) {
          field.rgb = nightView(field,at,dx,dy);
        }
        gl_FragColor = vec4(field.rgb*gain,1.);
        #include <colorspace_fragment>
      }`,
    uniforms:{image:{value:null},from:{value:new Vector3()},
      sunlight:{value:sunlight},darkness:{value:darkness},gain:{value:1}},
    side:BackSide,depthWrite:false,toneMapped:false,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  return mesh
}

const pause = () => new Promise(requestAnimationFrame)

// What surrounds a home, drawn into a cube map in the axes of its own plan:
// +z leaves through the living-room window. The viewer then needs a few
// texture lookups instead of the site model. The models stay loaded until the
// visitor leaves, because building them takes far longer than drawing: the
// picture can then follow the visitor from window to window. The home's own
// building is too close for a flat picture, so keep it apart, as meshes in
// the axes of the viewer. Returns null once cancelled.
export async function openScenery(renderer,home,{plan,date,minutes,size,highQuality=false,cancelled=()=>false}) {
  const [data,...images] = await loadFiles()
  if (cancelled()) return null
  const {normal} = homeWindow(home), base = floorBase(home.floor,home.buildingId)
  const {toSite} = placeHome(plan,home)
  const far = new Scene(), near = new Scene(), copy = new Scene()
  const lens = new OrthographicCamera(-1,1,1,-1,0,1)

  const {direction,altitude} = sunAt(date,minutes)
  const sky = skyAt(altitude)
  // Most homes are up in the evening, few before dawn.
  const night = {strength:1-MathUtils.smoothstep(altitude,-5,3),share:minutes>720 ? .55 : .16}
  const darkness = MathUtils.smoothstep(-altitude,0,7)
  const h = Math.max(altitude,0)*rad
  const beam = [altitude<12 ? '#ffd9ae' : highQuality ? '#ffeed6' : '#fff3dd',
    (highQuality ? 2.56 : 2.25)*Math.sqrt(Math.sin(h))]
  const daylight = highQuality && altitude>0 ? ['#dceeff','#e6dccc',.92+.72*Math.sin(h)] : ['#edf6ff','#f3eee8',
    altitude>0 ? 1.1+.8*Math.sin(h) : MathUtils.mapLinear(Math.max(altitude,-8),-8,0,.16,1.1)]
  if (darkness>0) {
    daylight[0] = new Color(daylight[0]).lerp(new Color('#9ebef4'),darkness)
    daylight[1] = new Color(daylight[1]).lerp(new Color('#7383a6'),darkness)
  }
  function light(parent) {
    const sun = new DirectionalLight(...beam)
    sun.position.set(direction[0]*Math.cos(h),Math.sin(h),direction[1]*Math.cos(h)).multiplyScalar(640)
    parent.add(sun,sun.target,new HemisphereLight(...daylight))
    return sun
  }
  // The light that the same sun and sky give a surface, by the direction
  // that it faces in the axes of the viewer.
  function wallLight(x,y,z) {
    const u = x*normal[1]+z*normal[0], v = z*normal[1]-x*normal[0]
    const facing = Math.max(0,(u*direction[0]+v*direction[1])*Math.cos(h)+y*Math.sin(h))
    return new Color(daylight[0]).lerp(new Color(daylight[1]),.5-y/2).multiplyScalar(daylight[2]/Math.PI)
      .add(new Color(beam[0]).multiplyScalar(beam[1]*facing/Math.PI))
  }
  light(far)
  const sun = light(near)
  sun.castShadow = altitude>0
  sun.shadow.camera.layers.enable(shadowOnly)
  Object.assign(sun.shadow.camera,{left:-405,right:405,bottom:-405,top:405,near:80,far:1200})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias = .45
  sun.shadow.bias = -.00015
  sun.shadow.radius = 2

  const anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy())
  const pictures = Object.fromEntries(patchNames.map((name,i)=>{
    const texture = new CanvasTexture(images[i])
    Object.assign(texture,{colorSpace:SRGBColorSpace,anisotropy})
    return [name,texture]
  }))
  const heaven = dome(sky)
  far.fog = new FogExp2(sky[0],.00011)
  const facade = neighbourFacade()
  const town = surroundings(data,pictures,facade,woodland(data,images),highQuality ? textureFor('leaves') : null)
  lightUp(town.children.find(mesh=>mesh.material?.map===facade),'town',night)
  far.add(heaven,town)
  requestShaders(renderer,far,lens,true)
  await pause()
  if (cancelled()) {
    dispose(far)
    dispose(near)
    return null
  }
  const atlas = facadeTexture()
  let own
  for (const id of Object.keys(envelopes)) {
    const {geometry} = towerGeometry(id)
    const mesh = new Mesh(geometry,facadeMaterial(atlas,highQuality && !night.strength))
    mesh.castShadow = mesh.receiveShadow = true
    near.add(mesh)
    if (id!==home.buildingId) {
      lightUp(mesh,'estate',night)
      continue
    }
    // The home's own building only casts its shadow here.
    own = geometry
    mesh.layers.set(shadowOnly)
  }
  const garden = grounds(highQuality)
  // The same surroundings serve all rooms of this home. Above the crowns
  // the coarse foliage is already smaller than a few pixels per sprig.
  if (highQuality && base<40)
    garden.userData.focusLeaves(...toSite([plan.width/2000,plan.height/2000]),35)
  near.add(garden)
  // Materials only receive shadows while the renderer draws them.
  const {shadowMap} = renderer, {enabled} = shadowMap
  shadowMap.enabled = true
  requestShaders(renderer,near,lens,true)
  shadowMap.enabled = enabled
  await pause()
  if (cancelled()) {
    dispose(far)
    dispose(near)
    return null
  }

  const building = new Group()
  const wings = new Mesh(restOfBuilding(own,plan,home,wallLight),
    new MeshBasicMaterial({map:atlas,vertexColors:true,toneMapped:false}))
  lightUp(wings,'estate',night)
  building.add(homeStack(plan,{...stackHeights(home),light:wallLight}),wings)

  const print = new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    vertexShader:'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader:`uniform sampler2D image, depth; uniform vec2 range; varying vec2 at;
      void main() {
        float d = texture2D(depth,at).r, z = range.x*range.y/(range.y-d*(range.y-range.x));
        float away = z*length(vec3(at*2.-1.,1.));
        gl_FragColor = vec4(texture2D(image,at).rgb,d<1. ? min(1.,${closest.toFixed(2)}/away) : 0.);
      }`,
    uniforms:{image:{value:null},depth:{value:null},range:{value:new Vector2()}},depthTest:false,depthWrite:false,
    // The last colour counts, with the closer of both distances.
    blending:CustomBlending,blendSrc:OneFactor,blendDst:ZeroFactor,
    blendEquationAlpha:MaxEquation,blendSrcAlpha:OneFactor,blendDstAlpha:OneFactor,
  }))
  print.frustumCulled = false
  copy.add(print)
  // The site hides whatever lies behind it, so both can have their own
  // range of depths: leaves by the window and hills beyond the river. The
  // land outside starts some 5 m below the lowest windows on the edge. Turn
  // the cameras instead of the site, so that its shadows stay valid.
  const ranges = [[3,18000],[.3,1500]]
  const cubes = ranges.map(([start,end])=>{
    const cube = new CubeCamera(start,end,null)
    cube.coordinateSystem = WebGLCoordinateSystem
    cube.updateCoordinateSystem()
    cube.rotation.y = Math.atan2(normal[0],normal[1])
    return cube
  })
  const view = backdrop(highQuality ? Math.sqrt(Math.sin(h)) : 0,darkness), origin = new Vector3()
  let target = null, shaded = false, disposed = false

  // The view from a point in viewer millimetres. Draws one side per frame
  // into a second cube map and only then replaces the first in the backdrop,
  // so that the windows never show half of each. Finish one call before the
  // next. Resolves to false once the visitor has left.
  async function draw(from) {
    const {x,y,z} = from, [u,v] = toSite([x/1000,z/1000])
    for (const cube of cubes) {
      cube.position.set(u,base+y/1000,v)
      cube.updateMatrixWorld()
    }
    heaven.position.copy(cubes[0].position)
    const next = new WebGLCubeRenderTarget(size,{
      colorSpace:SRGBColorSpace,generateMipmaps:true,minFilter:LinearMipmapLinearFilter,depthBuffer:false,
    })
    // Cube maps cannot be multisampled. Draw each side flat, then copy it.
    const flat = new WebGLRenderTarget(size,size,{colorSpace:SRGBColorSpace,samples:4,
      depthTexture:new DepthTexture(size,size)})
    const {image,depth,range} = print.material.uniforms
    image.value = flat.texture
    depth.value = flat.depthTexture
    let done = false
    try {
      for (let side=0;side<6;side++) {
        if (disposed || cancelled()) return false
        const {autoClear} = renderer
        const {enabled,type,autoUpdate,needsUpdate} = renderer.shadowMap
        renderer.autoClear = false
        Object.assign(renderer.shadowMap,{enabled:true,type:PCFShadowMap,autoUpdate:false,needsUpdate:!shaded})
        try {
          for (const [i,scene] of [far,near].entries()) {
            renderer.setRenderTarget(flat)
            if (i) renderer.clearDepth()
            else renderer.clear()
            renderer.render(scene,cubes[i].children[side])
            // Mipmaps follow each copy, so only ask for them with the last one.
            next.texture.generateMipmaps = side===5 && i===1
            range.value.fromArray(ranges[i])
            renderer.setRenderTarget(next,side)
            if (!i) renderer.clear()
            renderer.render(copy,lens)
          }
          shaded = true
        } finally {
          renderer.setRenderTarget(null)
          renderer.autoClear = autoClear
          Object.assign(renderer.shadowMap,{enabled,type,autoUpdate,needsUpdate})
        }
        await pause()
      }
      if (disposed || cancelled()) return false
      done = true
      view.material.uniforms.image.value = next.texture
      origin.copy(from)
      target?.dispose()
      target = next
      return true
    } finally {
      flat.dispose()
      if (!done) next.dispose()
    }
  }
  // Call before each frame with the place of the visitor.
  function follow(eye) {
    view.material.uniforms.from.value.subVectors(eye,origin).divideScalar(1000)
  }
  // A picture stops at white, while daylight is several times brighter than
  // the room. Surfaces that mirror a small part of it need the difference.
  function brighten(on) { view.material.uniforms.gain.value = on ? 1+2.4*Math.sqrt(Math.sin(h)) : 1 }
  // Give back the shadows on the site. The next picture draws them again.
  function release() {
    sun.shadow.dispose()
    shaded = false
  }
  function close() {
    disposed = true
    target?.dispose()
    for (const scene of [far,near,building,copy,view]) dispose(scene)
  }
  requestShaders(renderer,copy,lens,true)
  // Windows show these, and so do reflections of the windows.
  for (const part of [building,view]) for (const toTexture of [false,true]) requestShaders(renderer,part,lens,toTexture)
  if (await shadersReady(renderer) && !cancelled())
    return {building,backdrop:view,draw,follow,brighten,release,dispose:close}
  close()
  return null
}
