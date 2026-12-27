import { DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three'
import { sunLayer } from '../unit/sunlight.js'
import { arranger } from './arrange.js'
import { builds } from './builds.js'
import { catalog } from './catalog.js'
import { lampRig } from './lampLight.js'
import { sculpt } from './shapes.js'

const rad=Math.PI/180, up=new Vector3(0,1,0)

// Boxes along the axes of the plan that together cover a turned box.
function strips([x,z,w,d],[ox,oz],turn,step) {
  const c=Math.cos(turn), s=Math.sin(turn)
  const corners=[[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(([a,b])=>[ox+a*c+b*s,oz-a*s+b*c])
  const zs=corners.map(p=>p[1]), low=Math.min(...zs), high=Math.max(...zs)
  if (Math.abs(Math.sin(2*turn))<.01) {
    const xs=corners.map(p=>p[0])
    return [[Math.min(...xs),low,Math.max(...xs)-Math.min(...xs),high-low]]
  }
  const count=Math.ceil((high-low)/step), h=(high-low)/count
  return Array.from({length:count},(_,i)=>{
    const at=low+(i+.5)*h, xs=[]
    corners.forEach((a,k)=>{
      const b=corners[(k+1)%4]
      if ((a[1]-at)*(b[1]-at)<=0 && a[1]!==b[1]) xs.push(a[0]+(at-a[1])/(b[1]-a[1])*(b[0]-a[0]))
    })
    return [Math.min(...xs),low+i*h,Math.max(...xs)-Math.min(...xs),h]
  })
}

// The shape of one product. `flip` swaps left and right, for a cabinet that
// can be mounted on either side.
export function shapeOf({product,look,pose,flip=false}) {
  const {looks,size,reach,foot}=catalog[product], s=sculpt()
  builds[product](s,(looks[look] ?? Object.values(looks)[0]).paint,pose)
  if (flip) s.flip()
  // The published size of a lamp with arms belongs to one of its poses.
  return s.finish(reach ? null : size,!!foot)
}

// The glass top of a table: clear from above, and a mirror of the bright
// room at a low angle.
const clearTop=({skyAmount,houseLights})=>new ShaderMaterial({
  uniforms:{skyAmount,houseLights},transparent:true,depthWrite:false,side:DoubleSide,
  vertexShader:`varying vec3 n, eye;
    void main() {
      vec4 at=modelMatrix*vec4(position,1.);
      n=mat3(modelMatrix)*normal;
      eye=cameraPosition-at.xyz;
      gl_Position=projectionMatrix*viewMatrix*at;
    }`,
  fragmentShader:`varying vec3 n, eye;
    uniform float skyAmount, houseLights;
    void main() {
      float glance=pow(1.-abs(dot(normalize(n),normalize(eye))),3.);
      gl_FragColor=vec4(vec3(.80,.86,.84)*max(.10,max(.95*skyAmount,.72*houseLights)),.10+.70*glance);
      #include <colorspace_fragment>
    }`,
})

// The shapes made so far. They stay for the next home, as each takes a
// moment, and only their copy on the graphics card is given back.
const shapes=new Map()

// items: {id, product, look, x, z, y, turn, flip, pose, on}. x and z are the
// middle of the footprint in plan mm, turn is in degrees. view: what the
// viewer shares for arranging them by hand, see arrange.js.
export function furnishing(renderer,uniforms,view) {
  const rig=lampRig(renderer,uniforms), used=new Set()
  // By item, in the order of the items.
  let placed=new Map(), lamps=[], shown, model, plan, material, glazing
  // A mirrored home is reflected as a whole. Reflect its furniture once
  // more, or a drawer unit would come out on the wrong side.
  function known({product,look,pose,flip=false}) {
    const swap=flip!==!!plan.mirrored, key=JSON.stringify([product,look,pose,swap])
    if (!shapes.has(key)) shapes.set(key,shapeOf({product,look,pose,flip:swap}))
    const shape=shapes.get(key)
    used.add(shape)
    return shape
  }
  // Move a mesh, and with it the bounds that shade the room.
  function put(piece,item) {
    const {mesh,shape}=piece, {x,z,y=0,on=true}=item, turn=(item.turn ?? 0)*rad
    piece.item=item
    mesh.position.set(x,y,z)
    mesh.rotation.y=turn
    mesh.updateMatrix()
    piece.stale=true
    piece.lamps=shape.lamps.map(lamp=>({...lamp,on,
      at:new Vector3(...lamp.at).applyMatrix4(mesh.matrix).toArray(),
      aim:new Vector3(...lamp.aim).applyAxisAngle(up,turn).normalize().toArray()}))
  }
  function bound(piece) {
    if (!piece.stale) return
    piece.stale=false
    const {mesh,shape,item:{x,z,y=0}}=piece, turn=mesh.rotation.y
    Object.assign(mesh.userData,{ranges:[],panes:[],
      occluders:shape.occluders.flatMap(([[a,b,c],[d,e,f]])=>strips([a,c,d-a,f-c],[x,z],turn,50)
        .map(([u,v,w,h])=>[[u,b+y,v],[u+w,e+y,v+h]])),
      obstacles:y>300 ? [] : shape.obstacles.flatMap(box=>strips(box,[x,z],turn,100)),
    })
  }
  function make(item) {
    const shape=known(item), mesh=new Mesh(shape.geometry,material)
    mesh.name='decor/'+item.product
    mesh.userData.item=item.id
    mesh.layers.enable(sunLayer)
    // Glass takes no part in shadows, nor in picking a piece.
    if (shape.glass) mesh.add(new Mesh(shape.glass,glazing??=clearTop(uniforms)))
    return {mesh,shape}
  }
  // The number of a lamp in the room belongs to the mesh, not to the shared
  // shape. Only the first of several lamps can use the shape as it is.
  function number(piece,first) {
    const {mesh,shape}=piece
    if ((piece.first ?? 0)===first) return
    if (mesh.geometry!==shape.geometry) mesh.geometry.dispose()
    piece.first=first
    mesh.geometry=first ? shape.geometry.clone() : shape.geometry
    const {uv1}=mesh.geometry.attributes, own=shape.geometry.attributes.uv1
    if (first) for (let i=0;i<uv1.count;i++) uv1.setY(i,own.getY(i)+first)
  }
  const drop=({mesh,shape})=>{ if (mesh.geometry!==shape.geometry) mesh.geometry.dispose() }
  const looks=item=>JSON.stringify([item.product,item.look,item.pose,!!item.flip])
  function collect() {
    // Those that are on come first, as only so many can shine.
    lamps=[]
    for (const on of [true,false]) for (const piece of placed.values()) {
      if (!piece.lamps.length || (piece.item.on!==false)!==on) continue
      number(piece,lamps.length)
      lamps.push(...piece.lamps)
    }
    for (const piece of placed.values()) bound(piece)
    model.furnish([...placed.values()].map(piece=>piece.mesh))
  }
  const own={
    get placed() { return placed },
    // Returns whether anything has changed.
    show(next,nextPlan,{items,ceiling=true}) {
      uniforms.houseLights.value=ceiling ? 1 : 0
      if (next===model && items===shown) return false
      if (next!==model) {
        for (const piece of placed.values()) drop(piece)
        placed=new Map()
        model=next
        plan=nextPlan
        material=model.decorate()
      }
      shown=items
      const before=placed
      placed=new Map()
      items.forEach((item,i)=>{
        if (!catalog[item.product]) return
        const id=item.id ?? i, old=before.get(id)
        const piece=old && looks(old.item)===looks(item) ? old : make(item)
        if (piece===old) before.delete(id)
        if (piece.item!==item) put(piece,item)
        placed.set(id,piece)
      })
      for (const piece of before.values()) drop(piece)
      collect()
      return true
    },
    // While a piece is dragged: move only the meshes. `settle` brings the
    // light and the shadows of the room up to date.
    preview(items) {
      for (const item of items) put(placed.get(item.id),item)
    },
    settle:collect,
    light(scene,model,plan) { rig.update(scene,model,plan,lamps) },
    release() { rig.release() },
    dispose() {
      own.arrange?.dispose()
      for (const piece of placed.values()) drop(piece)
      for (const {geometry,glass} of used) { geometry.dispose(); glass?.dispose() }
      glazing?.dispose()
      rig.dispose()
    },
  }
  if (view) own.arrange=arranger(view,own)
  return own
}
