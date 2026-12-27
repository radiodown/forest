// Pictures of single products on a plain floor, for the list in the menu
// and for judging a shape. Only used by pilot.html?studio.
import {
  ACESFilmicToneMapping, Color, DirectionalLight, Mesh, MeshPhysicalMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, Scene, ShadowMaterial, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { catalog } from './catalog.js'
import { cover } from './cover.js'
import { shapeOf } from './furnish.js'

const feel={fabric:[.95,0],leather:[.42,0],timber:[.55,0],polished:[.12,1],satin:[.34,.7],matte:[.55,0],bulb:[1,0],reflector:[.6,0],rubber:[.8,0],pile:[1,0],cord:[.95,0],mirror:[.2,.25],
  glass:[.16,0],ribs:[.6,0]}

export function studio(host) {
  const renderer=new WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.toneMapping=ACESFilmicToneMapping
  renderer.toneMappingExposure=.70
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=PCFSoftShadowMap
  host.append(renderer.domElement)
  const scene=new Scene(), camera=new PerspectiveCamera(20,1,50,60000)
  scene.environment=new PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture
  scene.environmentIntensity=.62
  const sun=new DirectionalLight('#fff6ea',2.3)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.radius=6
  scene.add(sun,sun.target)
  const floor=new Mesh(new PlaneGeometry(20000,20000).rotateX(-Math.PI/2),new ShadowMaterial({opacity:.20}))
  floor.receiveShadow=true
  scene.add(floor)
  let shown=[]
  // One material per surface, with the baked shade in the vertex colour.
  function meshes(geometry) {
    const {surface,color,uv1}=geometry.attributes, index=geometry.index.array
    const tinted=geometry.clone(), tone=tinted.attributes.color
    for (let i=0;i<tone.count;i++) {
      const k=.30+.70*uv1.getX(i)
      tone.setXYZ(i,color.getX(i)*k,color.getY(i)*k,color.getZ(i)*k)
    }
    return Object.entries(cover).flatMap(([kind,number])=>{
      const own=[]
      for (let i=0;i<index.length;i+=3) if (surface.getX(index[i])===number) own.push(index[i],index[i+1],index[i+2])
      if (!own.length) return []
      const part=tinted.clone().setIndex(own), [roughness,metalness]=feel[kind]
      const mesh=new Mesh(part,new MeshPhysicalMaterial({vertexColors:true,roughness,metalness,
        sheen:kind==='fabric' || kind==='cord' ? .5 : 0,sheenRoughness:.7,sheenColor:new Color('#fff'),emissive:{bulb:'#fff1d8',glass:'#14171a'}[kind] ?? '#000'}))
      mesh.castShadow=mesh.receiveShadow=kind!=='bulb'
      return [mesh]
    })
  }
  return (id,look,{size=480,angle=32,pitch=16,zoom=1}={})=>{
    for (const mesh of shown) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose() }
    const {geometry,glass}=shapeOf({product:id,look}), {min,max}=geometry.boundingBox
    shown=meshes(geometry)
    if (glass) shown.push(new Mesh(glass,new MeshPhysicalMaterial({color:'#dfe9e5',roughness:.03,transparent:true,opacity:.22,depthWrite:false})))
    scene.add(...shown)
    const mid=new Vector3().addVectors(min,max).multiplyScalar(.5), a=angle*Math.PI/180, p=pitch*Math.PI/180
    const way=new Vector3(Math.sin(a)*Math.cos(p),Math.sin(p),Math.cos(a)*Math.cos(p)), reach=max.distanceTo(min)
    // Fill the picture whichever way the piece is long.
    camera.position.copy(mid).addScaledVector(way,reach*3.1)
    camera.lookAt(mid)
    camera.updateMatrixWorld()
    let wide=0
    for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z]) {
      const q=new Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse)
      wide=Math.max(wide,Math.abs(q.x/q.z),Math.abs(q.y/q.z))
    }
    camera.fov=2*Math.atan(wide*1.07/zoom)*180/Math.PI
    camera.updateProjectionMatrix()
    sun.position.set(mid.x-reach*.55,mid.y+reach*1.5,mid.z+reach*1.0)
    sun.target.position.copy(mid)
    Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:1,far:reach*4})
    sun.shadow.camera.updateProjectionMatrix()
    renderer.setSize(size,size,false)
    renderer.render(scene,camera)
    return renderer.domElement
  }
}
export { catalog }
