import {
  BackSide, BufferAttribute, CanvasTexture, Color, CubeCamera, DirectionalLight, FogExp2, Group, HemisphereLight,
  LinearMipmapLinearFilter, MathUtils, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, PCFShadowMap,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace, Scene, ShaderMaterial, SphereGeometry, TextureLoader,
  WebGLCoordinateSystem, WebGLCubeRenderTarget, WebGLRenderTarget,
} from 'three'
import { sunAt } from '../siteMetrics.js'
import { homeStack } from '../../unit/stack.js'
import { grounds } from './grounds.js'
import { placeHome, restOfBuilding, stackHeights } from './ownBuilding.js'
import { surroundings, patchNames } from './surroundings.js'
import { facadeTexture, floorBase, homeWindow, towerGeometry } from './towers.js'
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

const pause = () => new Promise(requestAnimationFrame)

// What surrounds a home, drawn into a cube map in the axes of its own plan:
// +z leaves through the living-room window. The viewer then needs one
// texture lookup instead of the site model. The models stay loaded until the
// visitor leaves, because building them takes far longer than drawing: the
// picture can then follow the visitor from window to window. The home's own
// building is too close for a flat picture, so keep it apart, as meshes in
// the axes of the viewer. Returns null once cancelled.
export async function openScenery(renderer,home,{plan,date,minutes,size,cancelled=()=>false}) {
  const [data,...images] = await loadFiles()
  if (cancelled()) return null
  const {normal} = homeWindow(home), base = floorBase(home.floor,home.buildingId)
  const {toSite} = placeHome(plan,home)
  const far = new Scene(), near = new Scene()

  const {direction,altitude} = sunAt(date,minutes)
  const sky = skyAt(altitude)
  // Most homes are up in the evening, few before dawn.
  const night = {strength:1-MathUtils.smoothstep(altitude,-5,3),share:minutes>720 ? .55 : .16}
  const h = Math.max(altitude,0)*rad
  const beam = [altitude<12 ? '#ffd9ae' : '#fff3dd',2.25*Math.sqrt(Math.sin(h))]
  const daylight = ['#edf6ff','#f3eee8',
    altitude>0 ? 1.1+.8*Math.sin(h) : MathUtils.mapLinear(Math.max(altitude,-8),-8,0,.16,1.1)]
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
  const facade = neighbourFacade(), town = surroundings(data,pictures,facade,woodland(data,images))
  lightUp(town.children.find(mesh=>mesh.material.map===facade),'town',night)
  far.add(heaven,town)
  await pause()
  const atlas = facadeTexture()
  let own
  for (const id of Object.keys(envelopes)) {
    const {geometry} = towerGeometry(id)
    const mesh = new Mesh(geometry,new MeshLambertMaterial({map:atlas,vertexColors:true}))
    mesh.castShadow = mesh.receiveShadow = true
    near.add(mesh)
    if (id!==home.buildingId) {
      lightUp(mesh,'estate',night)
      continue
    }
    // The home's own building only casts its shadow here.
    own = geometry
    mesh.material.colorWrite = mesh.material.depthWrite = false
  }
  near.add(grounds())
  await pause()

  const building = new Group()
  const wings = new Mesh(restOfBuilding(own,plan,home,wallLight),
    new MeshBasicMaterial({map:facadeTexture(),vertexColors:true,toneMapped:false}))
  lightUp(wings,'estate',night)
  building.add(homeStack(plan,{...stackHeights(home),light:wallLight}),wings)

  const copy = new Scene(), lens = new OrthographicCamera(-1,1,1,-1,0,1)
  const print = new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    vertexShader:'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader:'uniform sampler2D image; varying vec2 at; void main() { gl_FragColor = texture2D(image,at); }',
    uniforms:{image:{value:null}},depthTest:false,depthWrite:false,
  }))
  print.frustumCulled = false
  copy.add(print)
  // The site hides whatever lies behind it, so both can have their own
  // range of depths: leaves by the window and hills beyond the river. The
  // land outside starts some 5 m below the lowest windows on the edge. Turn
  // the cameras instead of the site, so that its shadows stay valid.
  const cubes = [[3,18000],[.3,1500]].map(([start,end])=>{
    const cube = new CubeCamera(start,end,null)
    cube.coordinateSystem = WebGLCoordinateSystem
    cube.updateCoordinateSystem()
    cube.rotation.y = Math.atan2(normal[0],normal[1])
    return cube
  })
  let target = null, shaded = false, disposed = false

  // The view from a point in viewer millimetres. Draws one side per frame
  // into a second cube map and only then replaces the first, so that the
  // windows never show half of each. Finish one call before the next.
  // Resolves to null once the visitor has left.
  async function draw({x,y,z}) {
    const [u,v] = toSite([x/1000,z/1000])
    for (const cube of cubes) {
      cube.position.set(u,base+y/1000,v)
      cube.updateMatrixWorld()
    }
    heaven.position.copy(cubes[0].position)
    const next = new WebGLCubeRenderTarget(size,{
      colorSpace:SRGBColorSpace,generateMipmaps:true,minFilter:LinearMipmapLinearFilter,depthBuffer:false,
    })
    // Cube maps cannot be multisampled. Draw each side flat, then copy it.
    const flat = new WebGLRenderTarget(size,size,{colorSpace:SRGBColorSpace,samples:4})
    print.material.uniforms.image.value = flat.texture
    let done = false
    try {
      for (let side=0;side<6;side++) {
        if (disposed) return null
        const {autoClear} = renderer
        const {enabled,type,autoUpdate,needsUpdate} = renderer.shadowMap
        renderer.autoClear = false
        Object.assign(renderer.shadowMap,{enabled:true,type:PCFShadowMap,autoUpdate:false,needsUpdate:!shaded})
        try {
          renderer.setRenderTarget(flat)
          renderer.clear()
          renderer.render(far,cubes[0].children[side])
          renderer.clearDepth()
          renderer.render(near,cubes[1].children[side])
          shaded = true
          // Mipmaps follow each copy, so only ask for them with the last one.
          next.texture.generateMipmaps = side===5
          renderer.setRenderTarget(next,side)
          renderer.render(copy,lens)
        } finally {
          renderer.setRenderTarget(null)
          renderer.autoClear = autoClear
          Object.assign(renderer.shadowMap,{enabled,type,autoUpdate,needsUpdate})
        }
        await pause()
      }
      if (disposed) return null
      done = true
      target?.dispose()
      target = next
      return next.texture
    } finally {
      flat.dispose()
      if (!done) next.dispose()
    }
  }
  function close() {
    disposed = true
    target?.dispose()
    for (const scene of [far,near,building,copy]) dispose(scene)
  }
  if (!cancelled()) return {building,draw,dispose:close}
  close()
  return null
}
