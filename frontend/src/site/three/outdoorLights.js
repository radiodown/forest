import {
  AdditiveBlending, DataTexture, DoubleSide, Group, InstancedMesh, LinearFilter, Matrix4, Mesh,
  MeshBasicMaterial, PlaneGeometry, RGFormat, ShaderMaterial,
} from 'three'
import { rectangle, surfaces, toWorld } from './geometry.js'
import { extendMaterial } from './night.js'

// A metre grid from the lowest forecourt up to the treetops. Store the
// sixteen horizontal slices in a 4 by 4 atlas. Each surface samples only
// its two adjacent slices, regardless of the number of lights in the park.
const width = 768, depth = 384, low = -6, layers = 16
export function bakeLights(sources) {
  const pixels = new Uint8Array(width*depth*layers*2)
  for (const {x,y,z,radius,height,power,cool} of sources) {
    const cx = x+width/2-.5, cz = z+depth/2-.5
    const lastX = Math.min(width-1,cx+radius), lastZ = Math.min(depth-1,cz+radius)
    const end = Math.min(layers-1,Math.floor(y+height-low))
    for (let j=Math.max(0,Math.ceil(y-height-low));j<=end;j++) {
      const dy = ((j+low-y)/height)**2
      const offset = j%4*width+Math.floor(j/4)*depth*width*4
      for (let v=Math.max(0,Math.ceil(cz-radius));v<=lastZ;v++) {
        const d = dy+((v-cz)/radius)**2
        if (d>=1) continue
        for (let u=Math.max(0,Math.ceil(cx-radius));u<=lastX;u++) {
          const dd = d+((u-cx)/radius)**2
          if (dd>=1) continue
          const i = (offset+v*width*4+u)*2+(cool?1:0)
          pixels[i] = Math.min(255,pixels[i]+Math.round(128*power*(1-dd)**2/(1+3*dd)))
        }
      }
    }
  }
  const texture = new DataTexture(pixels,width*4,depth*4,RGFormat)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

const field = /* glsl */ `
  uniform float outdoor;
  uniform sampler2D pools;
  vec2 sliceAt(vec2 at, float level) {
    vec2 tile = vec2(mod(level,4.),floor(level*.25));
    return texture2D(pools,(at+tile)*.25).rg;
  }
  vec3 localLight(vec3 point) {
    float h = clamp(point.y+${-low}.,0.,${layers-1}.);
    vec2 at = point.xz/vec2(${width}.,${depth}.)+.5;
    vec2 glow = mix(sliceAt(at,floor(h)),sliceAt(at,ceil(h)),fract(h));
    return glow.x*vec3(2.,1.07,.43)+glow.y*vec3(.48,1.78,2.35);
  }
`

const accents = {
  glass:`outgoingLight += outdoor*diffuseColor.rgb*vec3(.94,.64,.4)*smoothstep(.075,.32,diffuseColor.r);`,
  water:`outgoingLight += outdoor*diffuseColor.rgb*vec3(.06,.22,.29);`,
}

// A continuous strip, including the curved face of gate 3. Let the stone
// underneath show through the falloff, with the lettering in front.
function porticos(strips,strength) {
  const face = surfaces()
  for (const [a,b,top] of strips)
    face.panel(toWorld(a),toWorld(b),top-1,top,'#ffffff')
  return new Mesh(face.build(),new ShaderMaterial({
    uniforms:{strength},
    vertexShader:`
      varying float drop;
      void main() {
        drop = .9-uv.y;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float strength;
      varying float drop;
      void main() {
        float d = abs(drop);
        float glow = .23*exp(-d*4.)+1.1*exp(-d*32.);
        gl_FragColor = vec4(vec3(1.,.72,.43),strength*glow);
        #include <colorspace_fragment>
      }`,
    transparent:true,side:DoubleSide,depthWrite:false,blending:AdditiveBlending,
  }))
}

// One draw for the metal posts and one for the frosted lanterns. Small
// depth-tested discs soften the bright cores when seen against the trees.
function lanterns(posts,strength) {
  const root = new Group(), metal = surfaces(), glass = surfaces()
  const halos = new InstancedMesh(new PlaneGeometry(2,2),new ShaderMaterial({
    uniforms:{strength},
    vertexShader:`
      varying vec2 offset;
      void main() {
        offset = position.xy;
        vec4 center = modelViewMatrix * instanceMatrix[3];
        center.xy += offset * instanceMatrix[0].x;
        center.z += .24;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader:`
      uniform float strength;
      varying vec2 offset;
      void main() {
        float r = length(offset);
        float glow = max(0.,1.-r);
        gl_FragColor = vec4(vec3(1.,.68,.32),strength*glow*glow/(1.+60.*r*r));
        #include <colorspace_fragment>
      }`,
    transparent:true,depthWrite:false,blending:AdditiveBlending,
  }),posts.length)
  const placement = new Matrix4()
  posts.forEach(({point,tall},i)=>{
    const [x,z] = toWorld(point), h = tall ? 3.68 : .94, size = tall ? .23 : .13
    const square = r=>rectangle(x-r,z-r,x+r,z+r)
    const body = '#26313b', rim = '#64584a'
    metal.block(square(.115),0,.18,rim,body)
    metal.block(square(tall ? .064 : .089),.18,h-.16,body,rim)
    metal.block(square(size),h-.2,h-.15,body,rim)
    glass.block(square(size*.82),h-.15,h+.13,'#ffedc4','#ffe4b1')
    metal.block(square(size*1.09),h+.13,h+.19,body,rim)
    halos.setMatrixAt(i,placement.makeScale(tall ? 2.45 : 1.45,1,1).setPosition(x,h,z))
  })
  const casing = new Mesh(metal.build(),new MeshBasicMaterial({vertexColors:true,side:DoubleSide}))
  const bulbs = new Mesh(glass.build(),new MeshBasicMaterial({vertexColors:true,side:DoubleSide}))
  // Decorative fixtures should never intercept a facility pick.
  casing.raycast = bulbs.raycast = ()=>{}
  root.add(casing,bulbs,halos)
  root.name = '산책로 조명 (추정)'
  return {root,bulbs}
}

export function outdoorLights() {
  const sources = [], posts = [], strips = []
  const outdoor = {value:0}, pools = {value:null}
  const windows = {night:outdoor,lit:{value:0}}
  let fixtures
  function pool(point,y,radius,height,power,cool=false) {
    const [x,z] = toWorld(point)
    sources.push({x,y,z,radius,height,power,cool})
  }
  function post(point,aim,tall=false) {
    posts.push({point,tall})
    if (tall) pool(aim,1,11,5,.8)
    else pool(aim,.3,6,2.8,.72)
  }
  function strip(a,b,top) {
    strips.push([a,b,top])
  }
  function receive(material,kind) {
    if (kind==='brand') return extendMaterial(material,'brand',shader=>{
      shader.uniforms.outdoor = outdoor
      shader.fragmentShader = 'uniform float outdoor;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight = mix(outgoingLight,vec3(1.,.92,.76),outdoor);\n#include <opaque_fragment>')
    })
    if (!material.isMeshLambertMaterial) return material
    const accent = accents[kind] ?? ''
    return extendMaterial(material,'outdoor'+(accent ? kind : ''),shader=>{
      Object.assign(shader.uniforms,{outdoor,pools})
      shader.fragmentShader = field+shader.fragmentShader.replace('#include <opaque_fragment>',`
        if (outdoor>0.) {
          vec3 point = ((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz;
          if (point.y<9.) {
            vec3 facing = normalize(geometryNormal*mat3(viewMatrix));
            outgoingLight += outdoor*diffuseColor.rgb*localLight(point+facing*.42);
          }
          ${accent}
        }
        #include <opaque_fragment>`)
    })
  }
  function update({strength,share}) {
    outdoor.value = strength
    windows.lit.value = share
    if (!fixtures) return
    fixtures.root.visible = strength>0
    if (strength) {
      pools.value ??= bakeLights(sources)
      fixtures.bulbs.material.color.setScalar(.12+strength)
    }
  }
  function finish(root) {
    fixtures = lanterns(posts,outdoor)
    if (strips.length) fixtures.root.add(porticos(strips,outdoor))
    root.add(fixtures.root)
    update({strength:outdoor.value,share:windows.lit.value})
  }
  return {pool,post,strip,windows,receive,finish,update,dispose:()=>pools.value?.dispose()}
}
